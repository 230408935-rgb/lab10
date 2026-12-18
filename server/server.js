import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book, { GENRES } from "./models/Book.js";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

app.use(cors({ origin: CLIENT_ORIGIN }));
app.use(express.json());

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function validationDetails(error) {
  return Object.values(error.errors || {}).map((item) => item.message);
}

// One database-error translator is shared by every asynchronous route via the error middleware.
function translateDatabaseError(error) {
  if (error instanceof HttpError) {
    return { status: error.status, body: { error: error.message, ...(error.details ? { details: error.details } : {}) } };
  }
  if (error?.name === "ValidationError") {
    return { status: 400, body: { error: "Validation failed.", details: validationDetails(error) } };
  }
  if (error?.name === "CastError") {
    return { status: 400, body: { error: error.message } };
  }
  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || "value";
    return { status: 409, body: { error: `A record with this ${field} already exists.` } };
  }
  return null;
}

function requireValidId(id, label) {
  if (!isValidId(id)) throw new HttpError(400, `${label} must be a valid MongoDB ObjectId.`);
}

async function requireAuthor(authorId) {
  if (!isValidId(String(authorId ?? ""))) {
    throw new HttpError(400, "Author must be the id of an existing author.");
  }
  const author = await Author.findById(authorId);
  if (!author) throw new HttpError(400, "Author must be the id of an existing author.");
  return author;
}

function pickBookFields(body, { replace = false } = {}) {
  const fields = ["title", "author", "year", "genre", "read", "rating", "tags"];
  const result = {};
  for (const field of fields) {
    if (Object.hasOwn(body || {}, field)) result[field] = body[field];
  }
  if (replace) {
    // PUT replaces required fields too: missing title, author or year must fail validation.
    for (const field of ["title", "author", "year"]) {
      if (!Object.hasOwn(result, field)) result[field] = undefined;
    }
    for (const [field, value] of Object.entries({ genre: "other", read: false, rating: null, tags: [] })) {
      if (!Object.hasOwn(result, field)) result[field] = value;
    }
  }
  return result;
}

function pickAuthorFields(body) {
  const result = {};
  for (const field of ["name", "born"]) {
    if (Object.hasOwn(body || {}, field)) result[field] = body[field];
  }
  return result;
}

function parseQuery(req) {
  const allowed = ["genre", "read", "author", "tag", "q", "sort", "order", "limit", "page"];
  for (const key of Object.keys(req.query)) {
    if (!allowed.includes(key)) throw new HttpError(400, `Unknown query parameter: ${key}.`);
    if (Array.isArray(req.query[key])) throw new HttpError(400, `Query parameter "${key}" must not be repeated.`);
  }
  const query = req.query;
  if (query.genre !== undefined && !GENRES.includes(query.genre)) throw new HttpError(400, "Invalid genre filter.");
  if (query.read !== undefined && !["true", "false"].includes(query.read)) throw new HttpError(400, 'The "read" parameter must be true or false.');
  if (query.author !== undefined && !isValidId(query.author)) throw new HttpError(400, "Author filter must be a valid MongoDB ObjectId.");
  if (query.sort !== undefined && !["title", "year", "rating", "createdAt"].includes(query.sort)) throw new HttpError(400, "Sort must be title, year, rating or createdAt.");
  if (query.order !== undefined && !["asc", "desc"].includes(query.order)) throw new HttpError(400, "Order must be asc or desc.");
  const limit = query.limit === undefined ? 10 : Number(query.limit);
  const page = query.page === undefined ? 1 : Number(query.page);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new HttpError(400, "Limit must be an integer from 1 to 50.");
  if (!Number.isInteger(page) || page < 1) throw new HttpError(400, "Page must be a positive integer.");
  return { query, limit, page };
}

// AUTHORS
app.get("/api/authors", async (_req, res) => {
  const authors = await Author.find().collation({ locale: "en", strength: 2 }).sort({ name: 1 });
  res.status(200).json(authors);
});

app.get("/api/authors/:id", async (req, res) => {
  requireValidId(req.params.id, "Author id");
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, "Author not found.");
  res.status(200).json(author);
});

app.post("/api/authors", async (req, res) => {
  const author = new Author(pickAuthorFields(req.body));
  await author.save();
  res.location(`/api/authors/${author.id}`).status(201).json(author);
});

app.patch("/api/authors/:id", async (req, res) => {
  requireValidId(req.params.id, "Author id");
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, "Author not found.");
  Object.assign(author, pickAuthorFields(req.body));
  await author.save();
  res.status(200).json(author);
});

app.delete("/api/authors/:id", async (req, res) => {
  requireValidId(req.params.id, "Author id");
  const author = await Author.findById(req.params.id);
  if (!author) throw new HttpError(404, "Author not found.");
  const bookCount = await Book.countDocuments({ author: author._id });
  if (bookCount > 0) throw new HttpError(409, "This author cannot be deleted while books still reference them.");
  await author.deleteOne();
  res.status(204).end();
});

// BOOKS
app.get("/api/books", async (req, res) => {
  const { query, limit, page } = parseQuery(req);
  const filter = {};
  if (query.genre !== undefined) filter.genre = query.genre;
  if (query.read !== undefined) filter.read = query.read === "true";
  if (query.author !== undefined) filter.author = query.author;
  if (query.tag !== undefined) filter.tags = query.tag.trim().toLowerCase();
  if (query.q !== undefined) filter.title = { $regex: escapeRegex(query.q), $options: "i" };
  const sortField = query.sort || "createdAt";
  const sortDirection = query.order === "desc" ? -1 : 1;
  const sort = { [sortField]: sortDirection, _id: 1 };
  const [books, total] = await Promise.all([
    Book.find(filter).collation({ locale: "en", strength: 2 }).sort(sort).skip((page - 1) * limit).limit(limit).populate("author", "name"),
    Book.countDocuments(filter)
  ]);
  res.set("X-Total-Count", String(total)).status(200).json(books);
});

app.get("/api/books/:id", async (req, res) => {
  requireValidId(req.params.id, "Book id");
  const book = await Book.findById(req.params.id).populate("author", "name");
  if (!book) throw new HttpError(404, "Book not found.");
  res.status(200).json(book);
});

app.post("/api/books", async (req, res) => {
  const data = pickBookFields(req.body);
  if (data.author !== undefined) await requireAuthor(data.author);
  const book = new Book(data);
  await book.save();
  await book.populate("author", "name");
  res.location(`/api/books/${book.id}`).status(201).json(book);
});

app.put("/api/books/:id", async (req, res) => {
  requireValidId(req.params.id, "Book id");
  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, "Book not found.");
  const data = pickBookFields(req.body, { replace: true });
  if (data.author !== undefined) await requireAuthor(data.author);
  Object.assign(book, data);
  await book.save();
  await book.populate("author", "name");
  res.status(200).json(book);
});

app.patch("/api/books/:id", async (req, res) => {
  requireValidId(req.params.id, "Book id");
  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, "Book not found.");
  const data = pickBookFields(req.body);
  if (Object.hasOwn(data, "author")) await requireAuthor(data.author);
  Object.assign(book, data);
  await book.save();
  await book.populate("author", "name");
  res.status(200).json(book);
});

app.delete("/api/books/:id", async (req, res) => {
  requireValidId(req.params.id, "Book id");
  const book = await Book.findById(req.params.id);
  if (!book) throw new HttpError(404, "Book not found.");
  await book.deleteOne();
  res.status(204).end();
});

// Statistics are calculated from MongoDB on every request.
app.get("/api/stats", async (_req, res) => {
  const [result] = await Book.aggregate([
    { $facet: {
      summary: [{ $group: { _id: null, total: { $sum: 1 }, read: { $sum: { $cond: ["$read", 1, 0] } }, averageRating: { $avg: "$rating" } } }],
      genres: [{ $group: { _id: "$genre", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]
    } }
  ]);
  const summary = result.summary[0] || { total: 0, read: 0, averageRating: null };
  const byGenre = Object.fromEntries(result.genres.map((item) => [item._id, item.count]));
  res.status(200).json({
    total: summary.total,
    read: summary.read,
    unread: summary.total - summary.read,
    averageRating: summary.averageRating == null ? null : Math.round(summary.averageRating * 10) / 10,
    byGenre
  });
});

// Unknown API endpoints return JSON rather than Express's HTML response.
app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

// Express's four-parameter error middleware is deliberately registered last.
app.use((error, _req, res, _next) => {
  const translated = translateDatabaseError(error);
  if (translated) return res.status(translated.status).json(translated.body);
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Malformed JSON request body." });
  }
  console.error(error);
  return res.status(500).json({ error: "Something went wrong" });
});

async function start() {
  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([Author.init(), Book.init()]);
    app.listen(PORT, () => {
      console.log(`Reading List API running at http://localhost:${PORT}`);
      console.log(`MongoDB connected. Allowed client origin: ${CLIENT_ORIGIN}`);
    });
  } catch (error) {
    console.error("Could not connect to MongoDB. Check that MongoDB is running and MONGODB_URI is correct.", error.message);
    process.exit(1);
  }
}

start();
