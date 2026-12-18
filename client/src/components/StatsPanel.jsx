export default function StatsPanel({ stats }) {
  if (!stats) return <section className="stats"><p>Loading statistics…</p></section>;
  return <section className="stats"><div className="stats-title"><span className="eyebrow">YOUR PROGRESS</span><h2>Reading at a glance</h2></div><div className="stat-grid"><div><strong>{stats.total}</strong><span>Total books</span></div><div><strong>{stats.read}</strong><span>Read</span></div><div><strong>{stats.unread}</strong><span>To read</span></div><div><strong>{stats.averageRating ?? "—"}</strong><span>Average rating</span></div></div><div className="genre-list">{Object.entries(stats.byGenre).map(([genre, count]) => <span key={genre}>{genre} <b>{count}</b></span>)}</div></section>;
}
