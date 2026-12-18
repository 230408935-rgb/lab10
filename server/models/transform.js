// Shared JSON transform: expose MongoDB _id as id and hide internal fields.
export function publicDocumentTransform(_doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  delete ret.__v;
  return ret;
}
