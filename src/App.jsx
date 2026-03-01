import { useEffect, useMemo, useState } from "react";
import { fetchRows } from "./api";

const Header = () => (
  <header className="header">
    <div className="logo">PICTURE PALACE</div>
    <nav className="nav">
      <a href="#">Home</a>
      <a href="#">Series</a>
      <a href="#">Movies</a>
      <a href="#">New & Popular</a>
      <a href="#">My List</a>
    </nav>
    <button className="profile">User</button>
  </header>
);

const Hero = ({ featured }) => {
  if (!featured) {
    return <section className="hero skeleton" />;
  }

  return (
    <section
      className="hero"
      style={{ backgroundImage: `linear-gradient(to top, #141414 15%, rgba(20,20,20,0.2) 60%), url(${featured.backdrop})` }}
    >
      <div className="hero-content">
        <p className="hero-tag">Picture Palace Original</p>
        <h1>{featured.name}</h1>
        <p>{featured.summary}</p>
        <div className="hero-actions">
          <button className="btn btn-light">Play</button>
          <button className="btn btn-dark">More Info</button>
        </div>
      </div>
    </section>
  );
};

const Row = ({ title, items }) => (
  <section className="row-section">
    <h2>{title}</h2>
    <div className="row-scroll">
      {items.map((item) => (
        <article className="card" key={`${title}-${item.id}`}>
          <img src={item.poster} alt={item.name} loading="lazy" />
          <div className="card-meta">
            <h3>{item.name}</h3>
            <span>{item.year}</span>
          </div>
        </article>
      ))}
    </div>
  </section>
);

export default function App() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchRows();
        setRows(data);
      } catch (err) {
        setError(err.message || "Could not load content.");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const featured = useMemo(() => rows[0]?.items?.[0] || null, [rows]);

  return (
    <main className="app">
      <Header />
      <Hero featured={featured} />
      {error && <p className="error">{error}</p>}
      {loading
        ? [1, 2, 3].map((i) => (
            <section className="row-section" key={i}>
              <h2>Loading...</h2>
              <div className="row-scroll">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div className="card skeleton" key={idx} />
                ))}
              </div>
            </section>
          ))
        : rows.map((row) => <Row key={row.label} title={row.label} items={row.items} />)}
    </main>
  );
}