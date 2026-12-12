interface DashboardStatProps {
    label: string;
    value: number | string;
    accent?: boolean;
}

export default function DashboardStat({
    label,
    value,
    accent = false
}: DashboardStatProps) {
    return (
        <article
            className={
                accent
                    ? 'home-stat home-stat-accent'
                    : 'home-stat'
            }
        >
            <strong>
                {typeof value === 'number'
                    ? value.toLocaleString()
                    : value}
            </strong>

            <span>{label}</span>
        </article>
    );
}