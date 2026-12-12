import DashboardStat from '../../components/DashboardStat';

import {
    executiveStats,
    circulationSnapshot,
    attentionItems
} from '../../data/dashboard';

export default function HeadLibrarianDashboard() {
    const maximum = Math.max(
        ...circulationSnapshot.map((item) => item.value)
    );

    return (
        <div className="home-dashboard">
            <div className="home-stats stats-four">
                {executiveStats.map((stat) => (
                    <DashboardStat
                        key={stat.label}
                        label={stat.label}
                        value={stat.value}
                        accent
                    />
                ))}
            </div>

            <div className="home-two-columns">
                <section className="home-panel">
                    <div className="home-panel-heading">
                        <h3>Circulation snapshot</h3>
                    </div>

                    <div className="circulation-snapshot">
                        {circulationSnapshot.map((item) => (
                            <div
                                className="snapshot-row"
                                key={item.label}
                            >
                                <span>{item.label}</span>

                                <div className="snapshot-track">
                                    <div
                                        className="snapshot-bar"
                                        style={{
                                            width: `${item.value / maximum * 100}%`
                                        }}
                                    />
                                </div>

                                <small>{item.value}</small>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="home-panel">
                    <div className="home-panel-heading">
                        <h3>Needs your attention</h3>
                    </div>

                    {attentionItems.map((item) => (
                        <div
                            className="attention-row"
                            key={item.label}
                        >
                            <span
                                className={
                                    `attention-count ${item.type}`
                                }
                            >
                                {item.count}
                            </span>

                            <span>{item.label}</span>
                        </div>
                    ))}
                </section>
            </div>
        </div>
    );
}