const mongoose = require("mongoose");

const CATEGORIES = ["Boys PG", "Girls PG", "1 RK", "1 BHK", "2 BHK", "Independent Room", "2 Room Set", "Hostel"];
const FURNISHING = ["Furnished", "Semi-Furnished", "Unfurnished"];
const SHARING = ["Single", "Double", "Triple"];

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, enum: CATEGORIES },
    rent: { type: Number, required: true, min: 0 },
    deposit: { type: Number, required: true, min: 0 },
    furnishing: { type: String, required: true, enum: FURNISHING },
    sharing: { type: String, required: true, enum: SHARING },
    available: { type: Boolean, default: true },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    image: { type: String, default: "" },
    description: { type: String, default: "", maxlength: 500 }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Property", propertySchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.FURNISHING = FURNISHING;
module.exports.SHARING = SHARING;
