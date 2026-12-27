/* ============================================================
   Rental Era Ctown — Property Data
   ------------------------------------------------------------
   This file is the single source of truth for all listings.
   A future admin panel will read/write this same structure.

   HOW TO ADD A PROPERTY:
   Add an object to the `properties` array. All fields are
   required unless marked optional. Do NOT invent listings —
   only add real, verified properties.

   {
     id: "p001",                      // unique
     title: "Premium Boys PG near Graphic Era",
     category: "Boys PG",             // must match a category in index.html
     rent: 7000,                      // ₹ per month
     deposit: 10000,                  // refundable security deposit ₹
     furnishing: "Fully Furnished",   // Fully / Semi / Unfurnished
     available: true,                 // boolean
     location: "Clement Town, Dehradun",
     image: "",                       // optional path
     description: "Short blurb."      // optional
   }
   ============================================================ */

const properties = [
  // ✅ Example template (uncomment when a real listing exists):
  // {
  //   id: "p001",
  //   title: "Premium Boys PG near Graphic Era",
  //   category: "Boys PG",
  //   rent: 7000,
  //   deposit: 10000,
  //   furnishing: "Fully Furnished",
  //   available: true,
  //   location: "Clement Town, Dehradun",
  //   image: "",
  //   description: "Spacious rooms, meals included, high-speed Wi-Fi."
  // }
];

/* Do not edit below this line. */
if (typeof window !== "undefined") {
  window.RENTAL_ERA_PROPERTIES = properties;
}
