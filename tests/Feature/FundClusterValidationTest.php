<?php

use App\Models\FundCluster;
use App\Models\User;

it('allows letters, numbers, and hyphens in a fund cluster ID', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/fund-clusters', [
        'fund_cluster_id' => '01-IGF',
        'fund_description' => 'General Fund',
    ]);

    $response->assertSessionHasNoErrors();
    expect(FundCluster::where('fund_cluster_id', '01-IGF')->exists())->toBeTrue();
});

it('rejects unsupported characters in a fund cluster ID', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->from('/fund-clusters')->post('/fund-clusters', [
        'fund_cluster_id' => '01_IGF',
        'fund_description' => 'General Fund',
    ]);

    $response->assertSessionHasErrors(['fund_cluster_id']);
    expect(FundCluster::where('fund_cluster_id', '01_IGF')->exists())->toBeFalse();
});
