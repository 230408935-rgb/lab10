import { useCallback, useEffect, useMemo, useState } from "react";
import { addBook, getBooks, patchBook, removeBook, replaceBook } from "./api/books.js";
import { addAuthor, getAuthors, removeAuthor } from "./api/authors.js";
import { getStats } from "./api/stats.js";
import BookForm from "./components/BookForm.jsx";
import BookCard from "./components/BookCard.jsx";
import StatsPanel from "./components/StatsPanel.jsx";

const defaultFilters = { q: "", genre: "", read: "", author: "", tag: "", sort: "createdAt", order: "asc", limit: 6, page: 1 };

export default function App() {
  const [filters, setFilters] = useState(defaultFilters);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [authors, setAuthors] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [editingBook, setEditingBook] = useState(null);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorBorn, setAuthorBorn] = useState("");
  const [authorBusy, setAuthorBusy] = useState(false);
  const [authorError, setAuthorError] = useState("");

  const pageCount = Math.max(1, Math.ceil(total / filters.limit));
  const shownRange = useMemo(() => total === 0 ? "0 books" : `${(filters.page - 1) * filters.limit + 1}–${Math.min(filters.page * filters.limit, total)} of ${total}`, [filters.page, filters.limit, total]);

  const loadBooks = useCallback(async (signal) => {
    const result = await getBooks(filters, signal);
    setBooks(result.data);
    setTotal(Number(result.totalCount || 0));
  }, [filters]);

  const refreshStats = useCallback(async () => setStats(await getStats()), []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError("");
    getBooks(filters, controller.signal).then((result) => {
      if (!active) return;
      setBooks(result.data);
      setTotal(Number(result.totalCount || 0));
    }).catch((err) => { if (active && err.name !== "AbortError") setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; controller.abort(); };
  }, [filters]);

  useEffect(() => {
    Promise.all([getAuthors(), getStats()]).then(([authorList, statsData]) => { setAuthors(authorList); setStats(statsData); }).catch((err) => setError(err.message));
  }, []);

  function changeFilter(key, value) { setFilters((old) => ({ ...old, [key]: value, page: 1 })); }

  async function refreshAfterChange() {
    const [result, nextStats, nextAuthors] = await Promise.all([getBooks(filters), getStats(), getAuthors()]);
    // If a delete removed the final item from the current page, move back one page.
    const nextTotal = Number(result.totalCount || 0);
    const nextPages = Math.max(1, Math.ceil(nextTotal / filters.limit));
    if (filters.page > nextPages) {
      setFilters((old) => ({ ...old, page: nextPages }));
    } else {
      setBooks(result.data); setTotal(nextTotal);
    }
    setStats(nextStats); setAuthors(nextAuthors);
  }

  async function submitBook(data) {
    setSaving(true); setFormError("");
    try {
      if (editingBook) await replaceBook(editingBook.id, data); else await addBook(data);
      setEditingBook(null); await refreshAfterChange();
    } catch (err) { setFormError([err.message, ...(err.details || [])].join(" ")); }
    finally { setSaving(false); }
  }

  async function toggleRead(book) {
    setBusyId(book.id); setError("");
    try { const read = !book.read; await patchBook(book.id, { read, ...(read ? {} : { rating: null }) }); await refreshAfterChange(); }
    catch (err) { setError([err.message, ...(err.details || [])].join(" ")); }
    finally { setBusyId(null); }
  }
  async function rateBook(book, rating) {
    setBusyId(book.id); setError("");
    try { await patchBook(book.id, { rating }); await refreshAfterChange(); }
    catch (err) { setError([err.message, ...(err.details || [])].join(" ")); }
    finally { setBusyId(null); }
  }
  async function deleteBook(book) {
    if (!window.confirm(`Delete “${book.title}”?`)) return;
    setBusyId(book.id); setError("");
    try { await removeBook(book.id); if (editingBook?.id === book.id) setEditingBook(null); await refreshAfterChange(); }
    catch (err) { setError(err.message); }
    finally { setBusyId(null); }
  }
  async function createAuthor(event) {
    event.preventDefault(); setAuthorBusy(true); setAuthorError("");
    try { await addAuthor({ name: authorName, ...(authorBorn ? { born: Number(authorBorn) } : {}) }); setAuthorName(""); setAuthorBorn(""); setAuthors(await getAuthors()); }
    catch (err) { setAuthorError([err.message, ...(err.details || [])].join(" ")); }
    finally { setAuthorBusy(false); }
  }
  async function deleteAuthor(author) {
    if (!window.confirm(`Delete author ${author.name}?`)) return;
    setAuthorError("");
    try { await removeAuthor(author.id); setAuthors(await getAuthors()); if (filters.author === author.id) changeFilter("author", ""); }
    catch (err) { setAuthorError(err.message); }
  }

  return <main className="app-shell">
    <header className="hero"><div className="hero-copy"><span className="eyebrow light">A LITTLE SPACE FOR BIG STORIES</span><h1>Your reading<br/><em>journey.</em></h1><p>Keep the stories you love close, and make room for the ones still waiting.</p><a href="#library">Explore your library ↓</a></div><div className="hero-art" aria-hidden="true"><div className="book-art book-a"></div><div className="book-art book-b"></div><div className="book-art book-c"></div><span>✳</span></div></header>
    <div className="content"><StatsPanel stats={stats}/>
      <div className="workspace"><aside className="sidebar"><BookForm authors={authors} initialBook={editingBook} onSubmit={submitBook} onCancel={() => { setEditingBook(null); setFormError(""); }} busy={saving}/>{formError && <p className="error" role="alert">{formError}</p>}
        <section className="panel author-panel"><span className="eyebrow">PEOPLE BEHIND THE PAGES</span><h2>Authors</h2><form onSubmit={createAuthor}><label>Author name<input value={authorName} onChange={(e) => setAuthorName(e.target.value)} maxLength="100" required placeholder="Add an author"/></label><label>Birth year <span className="hint">optional</span><input type="number" min="1000" max={new Date().getFullYear()} value={authorBorn} onChange={(e) => setAuthorBorn(e.target.value)}/></label><button className="primary" disabled={authorBusy}>{authorBusy ? "Adding…" : "Add author"}</button></form>{authorError && <p className="error" role="alert">{authorError}</p>}<ul className="author-list">{authors.map((author) => <li key={author.id}><span>{author.name}{author.born ? <small> · {author.born}</small> : null}</span><button className="icon-button" title={`Delete ${author.name}`} onClick={() => deleteAuthor(author)}>×</button></li>)}</ul></section>
      </aside>
      <section className="library" id="library"><div className="library-heading"><div><span className="eyebrow">THE COLLECTION</span><h2>Your bookshelf</h2></div><span className="range">{shownRange}</span></div>
        <div className="filters"><input aria-label="Search title" placeholder="Search titles…" value={filters.q} onChange={(e) => changeFilter("q", e.target.value)}/><select aria-label="Genre" value={filters.genre} onChange={(e) => changeFilter("genre", e.target.value)}><option value="">All genres</option>{["fiction","non-fiction","science","history","fantasy","other"].map((g) => <option key={g}>{g}</option>)}</select><select aria-label="Read status" value={filters.read} onChange={(e) => changeFilter("read", e.target.value)}><option value="">All status</option><option value="true">Read</option><option value="false">To read</option></select><select aria-label="Author" value={filters.author} onChange={(e) => changeFilter("author", e.target.value)}><option value="">All authors</option>{authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select><input aria-label="Tag" placeholder="Filter tag" value={filters.tag} onChange={(e) => changeFilter("tag", e.target.value)}/><select aria-label="Sort" value={filters.sort} onChange={(e) => changeFilter("sort", e.target.value)}><option value="createdAt">Date added</option><option value="title">Title</option><option value="year">Year</option><option value="rating">Rating</option></select><select aria-label="Sort order" value={filters.order} onChange={(e) => changeFilter("order", e.target.value)}><option value="desc">Descending</option><option value="asc">Ascending</option></select></div>
        {error && <p className="error" role="alert">{error}</p>}{loading ? <div className="empty">Loading your books…</div> : books.length === 0 ? <div className="empty"><span>⌕</span><h3>No books found</h3><p>Try changing your filters or add a book.</p></div> : <div className="book-grid">{books.map((book) => <BookCard key={book.id} book={book} busy={busyId === book.id} onEdit={(selected) => { setEditingBook(selected); setFormError(""); window.scrollTo({ top: 0, behavior: "smooth" }); }} onToggleRead={toggleRead} onRate={rateBook} onDelete={deleteBook}/>)}</div>}
        <div className="pagination"><button disabled={filters.page <= 1 || loading} onClick={() => setFilters((old) => ({ ...old, page: old.page - 1 }))}>← Previous</button><span>Page {filters.page} of {pageCount}</span><button disabled={filters.page >= pageCount || loading} onClick={() => setFilters((old) => ({ ...old, page: old.page + 1 }))}>Next →</button></div>
      </section></div>
    </div><footer>Made for readers, one page at a time.</footer>
  </main>;
}
