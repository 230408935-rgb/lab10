import mongoose from "mongoose";
import Author from "./models/Author.js";
import Book from "./models/Book.js";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/readinglist";

const authors = [
  { name: "George Orwell", born: 1903 },
  { name: "Jane Austen", born: 1775 },
  { name: "Frank Herbert", born: 1920 },
  { name: "Mary Shelley", born: 1797 }
];

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  await Promise.all([Author.init(), Book.init()]);
  await Book.deleteMany({});
  await Author.deleteMany({});
  const createdAuthors = await Author.insertMany(authors);
  const [orwell, austen, herbert, shelley] = createdAuthors;
  await Book.insertMany([
    { title: "1984", author: orwell._id, year: 1949, genre: "fiction", read: true, rating: 5, tags: ["dystopia", "classic"] },
    { title: "Animal Farm", author: orwell._id, year: 1945, genre: "fiction", read: true, rating: 4, tags: ["satire"] },
    { title: "Pride and Prejudice", author: austen._id, year: 1813, genre: "fiction", read: true, rating: 5, tags: ["romance", "classic"] },
    { title: "Sense and Sensibility", author: austen._id, year: 1811, genre: "fiction", read: false, tags: [] },
    { title: "Dune", author: herbert._id, year: 1965, genre: "science", read: true, rating: 5, tags: ["space", "politics"] },
    { title: "Dune Messiah", author: herbert._id, year: 1969, genre: "science", read: false, tags: ["space"] },
    { title: "Frankenstein", author: shelley._id, year: 1818, genre: "fantasy", read: true, rating: 4, tags: ["gothic", "classic"] },
    { title: "The Last Man", author: shelley._id, year: 1826, genre: "fiction", read: false, tags: [] }
  ]);
  console.log("Seed complete: 4 authors and 8 books inserted.");
} catch (error) {
  console.error("Seed failed:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
