export default function BookCard({ book, busy, onEdit, onToggleRead, onRate, onDelete }) {
  return <article className="book-card">
    <div className="book-top"><span className={`genre genre-${book.genre}`}>{book.genre}</span><span className={book.read ? "read-status read" : "read-status"}>{book.read ? "Read" : "To read"}</span></div>
    <h3>{book.title}</h3><p className="byline">by {book.author?.name || "Unknown author"}</p>
    <div className="book-meta"><span>{book.year}</span><span>{book.rating == null ? "Not rated" : `★ ${book.rating}/5`}</span></div>
    {!!book.tags?.length && <div className="tags">{book.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
    <div className="actions"><button disabled={busy} onClick={() => onToggleRead(book)}>{book.read ? "Mark unread" : "Mark read"}</button><select aria-label={`Rating for ${book.title}`} value={book.rating ?? ""} disabled={!book.read || busy} onChange={(e) => onRate(book, e.target.value === "" ? null : Number(e.target.value))}><option value="">Rate</option>{[1,2,3,4,5].map((n) => <option key={n} value={n}>{n} ★</option>)}</select><button disabled={busy} onClick={() => onEdit(book)}>Edit</button><button className="danger" disabled={busy} onClick={() => onDelete(book)}>Delete</button></div>
  </article>;
}
