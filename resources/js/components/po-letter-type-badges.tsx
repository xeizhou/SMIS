interface PoLetterTypeBadgesProps {
    types?: string[];
}

export default function PoLetterTypeBadges({
    types = [],
}: PoLetterTypeBadgesProps) {
    const uniqueTypes = [...new Set(types)];

    if (uniqueTypes.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-wrap gap-1">
            {uniqueTypes.map((type) => (
                <span
                    key={type}
                    className="inline-flex items-center rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-400"
                    title="PO letter type"
                >
                    {type}
                </span>
            ))}
        </div>
    );
}
