import mongoose from "mongoose";
import { publicDocumentTransform } from "./transform.js";

const currentYear = new Date().getFullYear();
export const GENRES = ["fiction", "non-fiction", "science", "history", "fantasy", "other"];

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Book title is required."],
    trim: true,
    minlength: [1, "Title cannot be empty."],
    maxlength: [100, "Title cannot exceed 100 characters."]
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Author",
    required: [true, "An existing author is required."]
  },
  year: {
    type: Number,
    required: [true, "Publication year is required."],
    min: [1000, "Year must be at least 1000."],
    max: [currentYear, `Year cannot be later than ${currentYear}.`],
    validate: { validator: Number.isInteger, message: "Year must be an integer." }
  },
  genre: { type: String, enum: GENRES, default: "other" },
  read: { type: Boolean, default: false },
  rating: {
    type: Number,
    default: null,
    min: [1, "Rating must be from 1 to 5."],
    max: [5, "Rating must be from 1 to 5."],
    validate: {
      validator(value) {
        return value == null || (Number.isInteger(value) && this.read === true);
      },
      message: "A rating from 1 to 5 is allowed only when the book is marked as read."
    }
  },
  tags: {
    type: [{
      type: String,
      trim: true,
      lowercase: true,
      minlength: [1, "Tags cannot be empty."],
      maxlength: [20, "Each tag can contain at most 20 characters."],
    }],
    default: [],
    validate: { validator: (items) => items.length <= 5, message: "A book can have at most 5 tags." }
  }
}, {
  timestamps: true,
  strict: true,
  toJSON: { transform: publicDocumentTransform }
});

// Collation makes title comparisons case-insensitive within the same author.
bookSchema.index(
  { title: 1, author: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } }
);

const Book = mongoose.model("Book", bookSchema);
export default Book;
