import { useEffect, useState } from "react";
const blank = { title: "", author: "", year: new Date().getFullYear(), genre: "other", read: false, rating: "", tags: "" };
const genres = ["fiction", "non-fiction", "science", "history", "fantasy", "other"];

export default function BookForm({ authors, initialBook, onSubmit, onCancel, busy }) {
  const [form, setForm] = useState(blank);
  useEffect(() => {
    if (initialBook) setForm({ title: initialBook.title, author: initialBook.author.id, year: initialBook.year, genre: initialBook.genre, read: initialBook.read, rating: initialBook.rating ?? "", tags: (initialBook.tags || []).join(", ") });
    else setForm(blank);
  }, [initialBook]);
  function change(event) {
    const { name, value, type, checked } = event.target;
    setForm((old) => ({ ...old, [name]: type === "checkbox" ? checked : name === "year" ? Number(value) : value }));
  }
  function submit(event) {
    event.preventDefault();
    onSubmit({ title: form.title, author: form.author, year: Number(form.year), genre: form.genre, read: form.read, rating: form.read && form.rating !== "" ? Number(form.rating) : null, tags: form.tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean) });
  }
  return <form className="panel form-panel" onSubmit={submit}>
    <div className="panel-heading"><div><span className="eyebrow">YOUR LIBRARY</span><h2>{initialBook ? "Edit book" : "Add a book"}</h2></div>{initialBook && <button type="button" className="quiet" onClick={onCancel}>Cancel</button>}</div>
    <label>Title<input name="title" value={form.title} onChange={change} maxLength="100" required /></label>
    <label>Author<select name="author" value={form.author} onChange={change} required><option value="">Choose an author</option>{authors.map((author) => <option key={author.id} value={author.id}>{author.name}</option>)}</select></label>
    <div className="two-col"><label>Year<input name="year" type="number" min="1000" max={new Date().getFullYear()} value={form.year} onChange={change} required /></label><label>Genre<select name="genre" value={form.genre} onChange={change}>{genres.map((genre) => <option key={genre}>{genre}</option>)}</select></label></div>
    <label>Tags <span className="hint">comma separated, maximum 5</span><input name="tags" value={form.tags} onChange={change} placeholder="classic, mystery" /></label>
    <label className="check-label"><input type="checkbox" name="read" checked={form.read} onChange={change} /> I have read this book</label>
    <label>Rating<select name="rating" value={form.rating} onChange={change} disabled={!form.read}><option value="">No rating</option>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} / 5</option>)}</select></label>
    <button className="primary" disabled={busy || authors.length === 0}>{busy ? "Saving…" : initialBook ? "Save changes" : "Add to reading list"}</button>
    {authors.length === 0 && <p className="hint">Add an author before creating a book.</p>}
  </form>;
}
