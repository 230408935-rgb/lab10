import mongoose from "mongoose";
import { publicDocumentTransform } from "./transform.js";

const currentYear = new Date().getFullYear();

const authorSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Author name is required."],
    trim: true,
    minlength: [1, "Author name cannot be empty."],
    maxlength: [100, "Author name cannot exceed 100 characters."]
  },
  born: {
    type: Number,
    min: [1000, "Birth year must be at least 1000."],
    max: [currentYear, `Birth year cannot be later than ${currentYear}.`],
    validate: {
      validator: (value) => value == null || Number.isInteger(value),
      message: "Birth year must be an integer."
    }
  }
}, {
  timestamps: true,
  strict: true,
  toJSON: { transform: publicDocumentTransform }
});

authorSchema.index({ name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

const Author = mongoose.model("Author", authorSchema);
export default Author;
