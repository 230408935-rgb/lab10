# Reading List — Assignment 10

This project upgrades the Assignment 9 Reading List application. It uses React + Vite, Express 5, Mongoose, and MongoDB 8.

## 1. Requirements

- Node.js current LTS and npm
- Docker Desktop / Docker Engine with Docker Compose
- Git

## 2. Project structure

```text
assignment10/
├── compose.yaml
├── server/
│   ├── models/Book.js
│   ├── models/Author.js
│   ├── models/transform.js
│   ├── server.js
│   ├── seed.js
│   ├── .env.example
│   └── package.json
├── client/
│   ├── src/api/
│   ├── src/components/
│   ├── src/App.jsx
│   ├── src/main.jsx
│   ├── .env.example
│   ├── index.html
│   └── package.json
├── .gitignore
└── README.md
```

The old `server/booksStore.js` and `server/validate.js` are no longer used. Their responsibilities moved into MongoDB/Mongoose models and the API routes.

## 3. Installation and startup

Open three terminals from the repository root.

### Terminal 1 — MongoDB

```bash
docker compose up -d
docker compose ps
```

MongoDB is published only on `127.0.0.1:27017`. Its data is stored in the named volume `mongo_data`.

### Terminal 2 — API server

```bash
cd server
cp .env.example .env
npm install
npm run seed
npm run dev
```

Server defaults: `PORT=3000`, `CLIENT_ORIGIN=http://localhost:5173`, and `MONGODB_URI=mongodb://127.0.0.1:27017/readinglist`.

### Terminal 3 — React client

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. The client uses `VITE_API_URL` to locate the API.

Do not commit `.env`, `node_modules`, or passwords. Commit only the `.env.example` templates.

## 4. Seed data

`npm run seed` empties the books and authors collections and inserts four authors and eight books. It is repeatable and disconnects from MongoDB after completion. **It deletes existing collection data**, so do not run it when you need to preserve your own records.

## 5. API overview

### Authors

- `GET /api/authors`
- `GET /api/authors/:id`
- `POST /api/authors` — `{ "name": "Author Name", "born": 1980 }`
- `PATCH /api/authors/:id`
- `DELETE /api/authors/:id` — returns 409 while books still reference the author

### Books

- `GET /api/books` — supports `genre`, `read`, `author`, `tag`, `q`, `sort`, `order`, `limit`, and `page`
- `GET /api/books/:id`
- `POST /api/books`
- `PUT /api/books/:id`
- `PATCH /api/books/:id`
- `DELETE /api/books/:id`
- `GET /api/stats`

A book body example:

```json
{
  "title": "Example Book",
  "author": "PASTE_AN_EXISTING_AUTHOR_OBJECT_ID",
  "year": 2020,
  "genre": "fiction",
  "read": true,
  "rating": 4,
  "tags": ["example", "reading"]
}
```

List responses are arrays. The matching total before pagination is returned in `X-Total-Count`. Query parameters must appear once each. The default page size is 10 and the maximum is 50.

When sorting by `rating`, unrated books have MongoDB's `null` sort value: they appear before rated books in ascending order and after rated books in descending order. This is MongoDB's normal sort behavior for null values.

## 6. Testing with curl

Run the server and use a real author ObjectId from `GET /api/authors`. Replace `AUTHOR_ID` and `BOOK_ID` below with IDs from your database. Capture your actual terminal output and paste it into this README; do not submit invented or example output as test evidence.

```bash
# List with two filters; inspect X-Total-Count
curl --include "http://localhost:3000/api/books?genre=fiction&read=true&limit=3&page=1"

# Authors and one populated book
curl --include http://localhost:3000/api/authors
curl --include http://localhost:3000/api/books/BOOK_ID

# Create a book (save the returned Location and id)
curl --include -X POST http://localhost:3000/api/books \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Curl Test Book","author":"AUTHOR_ID","year":2022,"genre":"history","read":true,"rating":4,"tags":["curl","test"]}'

# Invalid body (details array)
curl --include -X POST http://localhost:3000/api/books \\
  -H "Content-Type: application/json" \\
  -d '{"title":"","author":"bad","year":999}'

# Rating while read is false
curl --include -X POST http://localhost:3000/api/books \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Unread Rated","author":"AUTHOR_ID","year":2021,"read":false,"rating":5}'

# Malformed ObjectId (400)
curl --include http://localhost:3000/api/books/not-an-object-id

# Well-formed but nonexistent ObjectId (404)
curl --include http://localhost:3000/api/books/000000000000000000000000

# Nonexistent author id (400)
curl --include -X POST http://localhost:3000/api/books \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Missing Author","author":"000000000000000000000000","year":2020}'

# Duplicate title + author (409 from MongoDB unique index)
# Repeat the same successful create request with the same title and author.

# Author with books cannot be deleted (409)
curl --include -X DELETE http://localhost:3000/api/authors/AUTHOR_ID

# Statistics before and after a successful change
curl --include http://localhost:3000/api/stats
curl --include -X PATCH http://localhost:3000/api/books/BOOK_ID \\
  -H "Content-Type: application/json" -d '{"read":false,"rating":null}'
curl --include http://localhost:3000/api/stats

# Delete returns 204; repeating it returns 404
curl --include -X DELETE http://localhost:3000/api/books/BOOK_ID
curl --include -X DELETE http://localhost:3000/api/books/BOOK_ID
```

Paste the real outputs for at least twelve requests here. Include status lines, response headers, and response bodies.

### Malformed JSON test

```bash
curl --include -X POST http://localhost:3000/api/authors \\
  -H "Content-Type: application/json" -d '{"name":'
```

## 7. MongoDB inspection evidence

Open a shell in the running MongoDB container:

```bash
docker compose exec mongo mongosh readinglist
```

Run and copy the actual output of:

```javascript
db.books.findOne()
db.authors.findOne()
db.books.getIndexes()
```

Explain in your own words:

- The `author` field in a book is stored as an ObjectId reference, not a copy of the author's full document.
- An author is stored as its own document in the `authors` collection.
- The compound unique index covers `title` and `author`; its collation makes title comparison case-insensitive.

## 8. Reasoning questions — write your observations

Answer each in 2–4 sentences after performing the experiment. These are prompts, not fabricated observations.

1. **Persistence:** Restart the server, then compare `docker compose down` + `up -d` with `docker compose down -v` + `up -d`. Record what happens to the books/authors. Explain the named volume `mongo_data`.
2. **Unique:** Create the same title/author twice. Record the duplicate error name and code (`11000`). Explain why `unique` creates a database index rather than acting as a Mongoose validator, and how the API maps it to HTTP 409.
3. **Update validators:** In a scratch script, test `findByIdAndUpdate` without options and with `{ runValidators: true }`, setting a future year. Record the difference. Explain why the required update routes load the document, change it, and call `save()`.
4. **Not found vs invalid:** Explain the difference between an invalid ObjectId string (400) and a valid ObjectId with no matching document (404).
5. **Embedding vs referencing:** Tags are small values owned by a book, so they are embedded. Authors are separate reusable resources, so books reference them. Describe a scenario that could change one of these design choices.
6. **Integrity and populate:** In a disposable test database, temporarily remove the author-delete guard, delete an author with books, and request one of those books. Record what happens. Explain the queries you observe when populating a list of books, using Mongoose debug output or MongoDB logs.
7. **Secrets and configuration:** The connection string belongs in `server/.env`, which is ignored by Git. `server/.env.example` contains safe placeholder settings; a classmate changes their local `.env` without changing source code.

## 9. Self-study notes

Research the official Mongoose and MongoDB documentation and add your own notes for:

- Case-insensitive unique compound indexes using collation (`locale: "en", strength: 2`).
- Aggregation `$facet`, `$group`, and how this project computes statistics in MongoDB.
- `mongoose.isValidObjectId()` compared with `mongoose.isObjectIdOrHexString()`; this API uses the stricter ObjectId-or-hex-string check.
- `mongoose.set("debug", true)` and the database operations generated by `populate()`.
- `lean()` returns plain JavaScript objects and does not apply document `toJSON` transforms in the same way as hydrated Mongoose documents; this API avoids `lean()` for returned book/author documents.
- `docker compose logs mongo` for MongoDB container logs.

## 10. Git workflow

Before starting Assignment 10, in the existing Assignment 9 repository:

```bash
git status
git tag assignment9-final
git push origin assignment9-final
```

Continue in that same repository, retaining the `.git` history. Do not create artificial/backdated commits. Make at least 15 meaningful commits as you implement and test each part. Suggested milestones:

1. Add MongoDB Compose service and environment examples.
2. Add shared Mongoose JSON transform.
3. Add Author schema and unique index.
4. Add Book schema and validation rules.
5. Add MongoDB seed script.
6. Add database connection before server startup.
7. Add author list and create routes.
8. Add author update and protected delete routes.
9. Replace in-memory book list with MongoDB queries.
10. Add book create, update, and delete routes.
11. Add query filters, sorting, and pagination.
12. Add database-backed statistics and error translation.
13. Split client API helpers and add author API.
14. Update book form/cards for authors and tags.
15. Add client filters, pagination, and error details.
16. Add curl and mongosh evidence to README after running tests.

Use normal commits with meaningful messages as you complete the work, for example `git add ...` followed by `git commit -m "Add Mongoose author model"`. The commit timestamps and changes should reflect your actual progress.

## 11. Challenges faced

Write a short paragraph about the actual problems you encountered, the error messages you saw, and how you fixed them.
#   l a b 1 0  
 