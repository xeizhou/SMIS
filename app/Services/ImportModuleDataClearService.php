<?php

namespace App\Services;

use App\Models\BonaVidaMonitoring;
use App\Models\Clearance;
use App\Models\Delivery;
use App\Models\EmployeeFileLocator;
use App\Models\ForDisposalMonitoring;
use App\Models\PirMonitoring;
use App\Models\PoLetterMonitoring;
use App\Models\RegspiMonitoring;
use App\Models\RRPPEMonitoring;
use App\Models\RrspMonitoring;
use App\Models\ServePo;
use App\Models\StockItem;
use App\Models\Supplier;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\Unit;
use App\Models\WmrMonitoring;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;

class ImportModuleDataClearService
{
    private const QUERY_CHUNK_SIZE = 500;

    private const MODULES = [
        'rrsp' => ['label' => 'RRSP Monitoring', 'import_directory' => 'rrsp'],
        'rrppe' => ['label' => 'RRPPE Monitoring', 'import_directory' => 'rrppe'],
        'regspi' => ['label' => 'RegSPI Monitoring', 'import_directory' => 'regspi'],
        'wmr' => ['label' => 'WMR Monitoring', 'import_directory' => 'wmr'],
        'bona-vida' => ['label' => 'Bona Vida Monitoring', 'import_directory' => 'bona-vida'],
        'purchase-orders' => ['label' => 'Purchase Orders', 'import_directory' => 'purchase-orders'],
        'po-letters' => ['label' => 'PO Letters', 'import_directory' => 'po-letters'],
        'deliveries' => ['label' => 'Deliveries', 'import_directory' => 'deliveries'],
        'suppliers' => ['label' => 'Suppliers', 'import_directory' => null],
        'offices' => ['label' => 'Offices', 'import_directory' => 'offices'],
        'employee-files' => ['label' => 'Employee Files', 'import_directory' => 'employee-files'],
        'clearance' => ['label' => 'Clearance', 'import_directory' => 'clearance'],
        'stock-items' => ['label' => 'Stock Items', 'import_directory' => 'items'],
        'units' => ['label' => 'Units', 'import_directory' => 'units'],
        'transactions' => ['label' => 'Transactions', 'import_directory' => 'transactions'],
    ];

    private array $attachmentPaths = [];

    public function supports(string $module): bool
    {
        return isset(self::MODULES[$module]);
    }

    public function label(string $module): string
    {
        return self::MODULES[$module]['label']
            ?? throw new InvalidArgumentException("Unknown import module [{$module}].");
    }

    public function importDirectory(string $module): ?string
    {
        if (! $this->supports($module)) {
            throw new InvalidArgumentException("Unknown import module [{$module}].");
        }

        return self::MODULES[$module]['import_directory'];
    }

    public function clear(string $module): int
    {
        if (! $this->supports($module)) {
            throw new InvalidArgumentException("Unknown import module [{$module}].");
        }

        $this->attachmentPaths = [];

        $deleted = DB::transaction(fn () => match ($module) {
            'rrsp' => $this->clearRrsp(),
            'rrppe' => $this->clearRrppe(),
            'regspi' => $this->clearRegspi(),
            'wmr' => $this->clearWmr(),
            'bona-vida' => $this->clearBonaVida(),
            'purchase-orders' => $this->clearPurchaseOrders(),
            'po-letters' => $this->clearPoLetters(),
            'deliveries' => $this->clearDeliveries(),
            'suppliers' => $this->clearSuppliers(),
            'offices' => $this->clearOffices(),
            'employee-files' => $this->clearEmployeeFiles(),
            'clearance' => $this->clearClearance(),
            'stock-items' => $this->clearStockItems(),
            'units' => $this->clearUnits(),
            'transactions' => $this->clearTransactions(),
        });

        foreach (array_unique($this->attachmentPaths) as $path) {
            Storage::disk('public')->delete($path);
        }

        return $deleted;
    }

    private function clearRrsp(): int
    {
        return $this->clearRrspWhere();
    }

    private function clearRrspWhere(?string $column = null, array $values = []): int
    {
        $rrspIds = $this->matchingValues('rrsp_monitoring', 'id', $column, $values);
        if ($rrspIds === []) {
            return 0;
        }

        $rrspNumbers = $this->matchingValues('rrsp_monitoring', 'rrsp_no', 'id', $rrspIds);
        $deleted = $this->clearRegspiWhere('rrsp_no', $rrspNumbers);
        $rrspItemIds = $this->matchingValues('rrsp_items', 'id', 'rrsp_monitoring_id', $rrspIds);
        $deleted += $this->clearDisposalsForItems('rrsp_item', $rrspItemIds);
        $deleted += $this->deleteWhereIn('rrsp_items', 'rrsp_monitoring_id', $rrspIds);
        $deleted += $this->deleteOwnedMetadata(RrspMonitoring::class, $rrspIds);
        $deleted += $this->deleteWhereIn('rrsp_monitoring', 'id', $rrspIds);

        return $deleted;
    }

    private function clearRrppe(): int
    {
        $ids = $this->matchingValues('rrppe_monitoring', 'id');
        if ($ids === []) {
            return 0;
        }

        $itemIds = $this->matchingValues('rrppe_items', 'id', 'rrppe_monitoring_id', $ids);
        $deleted = $this->clearDisposalsForItems('rrppe_item', $itemIds);
        $deleted += $this->deleteWhereIn('rrppe_items', 'rrppe_monitoring_id', $ids);
        $deleted += $this->deleteOwnedMetadata(RRPPEMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('rrppe_monitoring', 'id', $ids);

        return $deleted;
    }

    private function clearRegspi(): int
    {
        return $this->clearRegspiWhere();
    }

    private function clearRegspiWhere(?string $column = null, array $values = []): int
    {
        $ids = $this->matchingValues('regspi_monitoring', 'regspi_id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteOwnedMetadata(RegspiMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('regspi_monitoring', 'regspi_id', $ids);

        return $deleted;
    }

    private function clearWmr(): int
    {
        return $this->clearWmrWhere();
    }

    private function clearWmrWhere(?string $column = null, array $values = []): int
    {
        $ids = $this->matchingValues('wmr_monitoring', 'id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteWhereIn('wmr_items', 'wmr_monitoring_id', $ids);
        $deleted += $this->deleteOwnedMetadata(WmrMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('wmr_monitoring', 'id', $ids);

        return $deleted;
    }

    private function clearBonaVida(): int
    {
        return $this->clearBonaVidaWhere();
    }

    private function clearBonaVidaWhere(?string $column = null, array $values = []): int
    {
        $ids = $this->matchingValues('bona_vida_monitoring', 'bvm_id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteOwnedMetadata(BonaVidaMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('bona_vida_monitoring', 'bvm_id', $ids);

        return $deleted;
    }

    private function clearPurchaseOrders(?string $column = null, array $values = []): int
    {
        $poNumbers = $this->matchingValues('serve_po', 'po_number', $column, $values);
        if ($poNumbers === []) {
            return 0;
        }

        $deleted = $this->clearPirWhere('po_number', $poNumbers);
        $deleted += $this->clearDeliveriesWhere('po_number', $poNumbers);
        $deleted += $this->clearPoLettersWhere('po_number', $poNumbers);
        $deleted += $this->clearRrspWhere('po_number', $poNumbers);

        $taskIds = $this->matchingValues('tasks', 'id', 'po_number', $poNumbers);
        $deleted += $this->deleteTasks($taskIds);
        $deleted += $this->deleteWhereIn('po_inspection_entries', 'po_number', $poNumbers);
        $deleted += $this->deleteWhereIn('serve_po_items', 'po_number', $poNumbers);
        $deleted += $this->deleteOwnedMetadata(ServePo::class, $poNumbers);
        $deleted += $this->deleteWhereIn('serve_po', 'po_number', $poNumbers);

        return $deleted;
    }

    private function clearPirWhere(string $column, array $values): int
    {
        $ids = $this->matchingValues('pir_monitoring', 'pir_id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteOwnedMetadata(PirMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('pir_monitoring', 'pir_id', $ids);

        return $deleted;
    }

    private function clearPoLetters(?string $column = null, array $values = []): int
    {
        return $this->clearPoLettersWhere($column, $values);
    }

    private function clearPoLettersWhere(?string $column = null, array $values = []): int
    {
        $ids = $this->matchingValues('po_letter_monitoring', 'id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteOwnedMetadata(PoLetterMonitoring::class, $ids);
        $deleted += $this->deleteWhereIn('po_letter_monitoring', 'id', $ids);

        return $deleted;
    }

    private function clearDeliveries(): int
    {
        return $this->clearDeliveriesWhere();
    }

    private function clearDeliveriesWhere(?string $column = null, array $values = []): int
    {
        $ids = $this->matchingValues('delivery', 'delivery_id', $column, $values);
        if ($ids === []) {
            return 0;
        }

        $deleted = $this->deleteWhereIn('delivery_dates', 'delivery_id', $ids);
        $deleted += $this->deleteWhereIn('delivery_documents', 'delivery_id', $ids);
        $deleted += $this->deleteWhereIn('delivery_follow_ups', 'delivery_id', $ids);
        $deleted += $this->deleteOwnedMetadata(Delivery::class, $ids);
        $deleted += $this->deleteWhereIn('delivery', 'delivery_id', $ids);

        return $deleted;
    }

    private function clearSuppliers(): int
    {
        $supplierIds = $this->matchingValues('supplier_list', 'supplier_id');
        if ($supplierIds === []) {
            return 0;
        }

        $deleted = $this->clearPurchaseOrders('supplier_id', $supplierIds);
        $deleted += $this->clearDeliveriesWhere('supplier_id', $supplierIds);
        $deleted += $this->clearPoLettersWhere('supplier_id', $supplierIds);
        $deleted += $this->clearPirWhere('supplier_id', $supplierIds);
        $deleted += $this->clearWmrWhere('supplier_id', $supplierIds);
        $deleted += $this->deleteOwnedMetadata(Supplier::class, $supplierIds);
        $deleted += $this->deleteWhereIn('supplier_list', 'supplier_id', $supplierIds);

        return $deleted;
    }

    private function clearOffices(): int
    {
        $officeCodes = $this->matchingValues('offices', 'office_code');
        if ($officeCodes === []) {
            return 0;
        }

        $deleted = $this->clearPurchaseOrders('end_user', $officeCodes);
        $deleted += $this->clearWmrWhere('office_code', $officeCodes);
        $deleted += $this->clearBonaVidaWhere('office_code', $officeCodes);
        $deleted += $this->deleteWhereIn('transactions', 'office_code', $officeCodes);
        $deleted += $this->deleteOwnedMetadata(Office::class, $officeCodes);
        $deleted += $this->deleteWhereIn('offices', 'office_code', $officeCodes);

        return $deleted;
    }

    private function clearEmployeeFiles(): int
    {
        return $this->clearSimpleTable('employee_file_locator', 'efr_id', EmployeeFileLocator::class);
    }

    private function clearClearance(): int
    {
        $ids = $this->matchingValues('clearance', 'clearance_id');
        if ($ids === []) {
            return 0;
        }

        $taskIds = $this->matchingValues('tasks', 'id', 'clearance_id', $ids);
        $deleted = $this->deleteTasks($taskIds);
        $deleted += $this->deleteWhereIn('clearance_clearance_office', 'clearance_id', $ids);
        $deleted += $this->deleteOwnedMetadata(Clearance::class, $ids);
        $deleted += $this->deleteWhereIn('clearance', 'clearance_id', $ids);

        return $deleted;
    }

    private function clearStockItems(): int
    {
        $stockNumbers = $this->matchingValues('stock_items', 'stock_no');
        if ($stockNumbers === []) {
            return 0;
        }

        $deleted = $this->clearRegspiWhere('stock_no', $stockNumbers);
        $deleted += $this->deleteWhereIn('transactions', 'stock_no', $stockNumbers);
        $deleted += $this->deleteWhereIn('items', 'stock_no', $stockNumbers);
        $rrppeItemIds = $this->matchingValues('rrppe_items', 'id', 'stock_no', $stockNumbers);
        $deleted += $this->clearDisposalsForItems('rrppe_item', $rrppeItemIds);
        $deleted += $this->deleteWhereIn('rrppe_items', 'stock_no', $stockNumbers);
        $deleted += $this->deleteWhereIn('serve_po_items', 'stock_no', $stockNumbers);
        $deleted += $this->deleteWhereIn('stock_item_unit', 'stock_no', $stockNumbers);
        $deleted += $this->deleteOwnedMetadata(StockItem::class, $stockNumbers);
        $deleted += $this->deleteWhereIn('stock_items', 'stock_no', $stockNumbers);

        return $deleted;
    }

    private function clearUnits(): int
    {
        $unitIds = $this->matchingValues('units', 'unitID');
        if ($unitIds === []) {
            return 0;
        }

        $deleted = $this->deleteWhereIn('transactions', 'unitID', $unitIds);
        $deleted += $this->deleteWhereIn('items', 'unitID', $unitIds);
        $deleted += $this->deleteWhereIn('stock_item_unit', 'unitID', $unitIds);
        $deleted += $this->deleteOwnedMetadata(Unit::class, $unitIds);
        $deleted += $this->deleteWhereIn('units', 'unitID', $unitIds);

        return $deleted;
    }

    private function clearTransactions(): int
    {
        return $this->clearSimpleTable('transactions', 'transactionID', Transaction::class);
    }

    private function clearSimpleTable(string $table, string $key, string $modelClass): int
    {
        $ids = $this->matchingValues($table, $key);
        if ($ids === []) {
            return 0;
        }

        return $this->deleteOwnedMetadata($modelClass, $ids)
            + $this->deleteWhereIn($table, $key, $ids);
    }

    private function deleteTasks(array $taskIds): int
    {
        if ($taskIds === []) {
            return 0;
        }

        return $this->deleteOwnedMetadata(Task::class, $taskIds)
            + $this->deleteWhereIn('tasks', 'id', $taskIds);
    }

    private function clearDisposalsForItems(string $sourceType, array $itemIds): int
    {
        if ($itemIds === []) {
            return 0;
        }

        $disposalIds = DB::table('for_disposal_monitoring')
            ->where('source_type', $sourceType)
            ->whereIn('source_id', $itemIds)
            ->pluck('id')
            ->all();

        if ($disposalIds === []) {
            return 0;
        }

        return $this->deleteOwnedMetadata(ForDisposalMonitoring::class, $disposalIds)
            + $this->deleteWhereIn('for_disposal_monitoring', 'id', $disposalIds);
    }

    private function deleteOwnedMetadata(string $modelClass, array $ids): int
    {
        if ($ids === []) {
            return 0;
        }

        /** @var Model $model */
        $model = app($modelClass);
        $morphType = $model->getMorphClass();
        $stringIds = array_map('strval', $ids);

        $deleted = 0;
        foreach (array_chunk($stringIds, self::QUERY_CHUNK_SIZE) as $idChunk) {
            $attachments = DB::table('attachments')
                ->where('attachable_type', $morphType)
                ->whereIn('attachable_id', $idChunk)
                ->get(['id', 'file_path']);

            foreach ($attachments as $attachment) {
                $this->attachmentPaths[] = $attachment->file_path;
            }

            $deleted += $this->deleteWhereIn('attachments', 'id', $attachments->pluck('id')->all());
            $deleted += DB::table('archives')
                ->where('archivable_type', $morphType)
                ->whereIn('archivable_id', $idChunk)
                ->delete();
        }

        return $deleted;
    }

    private function matchingValues(string $table, string $key, ?string $column = null, array $values = []): array
    {
        $query = DB::table($table);
        if ($column !== null) {
            if ($values === []) {
                return [];
            }

            $query->whereIn($column, $values);
        }

        if ($column === null) {
            return $query->pluck($key)->all();
        }

        $matches = [];
        foreach (array_chunk($values, self::QUERY_CHUNK_SIZE) as $valueChunk) {
            $matches = array_merge(
                $matches,
                DB::table($table)->whereIn($column, $valueChunk)->pluck($key)->all()
            );
        }

        return $matches;
    }

    private function deleteWhereIn(string $table, string $column, array $values): int
    {
        if ($values === []) {
            return 0;
        }

        $deleted = 0;
        foreach (array_chunk($values, self::QUERY_CHUNK_SIZE) as $valueChunk) {
            $deleted += DB::table($table)->whereIn($column, $valueChunk)->delete();
        }

        return $deleted;
    }
}
