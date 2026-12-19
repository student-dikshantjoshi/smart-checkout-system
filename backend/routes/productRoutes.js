import express from "express";
import Product from "../models/Product.js";
import axios from "axios";

const router = express.Router();

// Get every product in the store catalogue
router.get("/", async (_req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch {
    res.status(500).json({ message: "Could not load products" });
  }
});

// Find a store product by barcode
router.get("/:barcode", async (req, res) => {
  try {
    const product = await Product.findOne({ barcode: req.params.barcode });
    if (!product) return res.status(404).json({ message: "Product not found in store catalogue" });
    res.json(product);
  } catch {
    res.status(500).json({ message: "Could not search product" });
  }
});

// Add a product
router.post("/", async (req, res) => {
  try {
    const { barcode, name, price, quantity } = req.body;
    if (!barcode?.trim() || !name?.trim() || price === "" || price === undefined || quantity === "" || quantity === undefined) {
      return res.status(400).json({ message: "Barcode, name, price and quantity are required" });
    }
    const product = await Product.create(req.body);
    res.status(201).json(product);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "This barcode already exists" });
    res.status(400).json({ message: error.message || "Invalid product details" });
  }
});

// Update a product
router.put("/:id", async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true
    });
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json(product);
  } catch (error) {
    res.status(400).json({ message: error.message || "Could not update product" });
  }
});

// Delete a product
router.delete("/:id", async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Product deleted" });
  } catch {
    res.status(400).json({ message: "Could not delete product" });
  }
});

// Third-party food information lookup
router.get("/food/:barcode", async (req, res) => {
  try {
    const response = await axios.get(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(req.params.barcode)}.json`,
      { timeout: 8000, headers: { "User-Agent": "SmartCheckoutStudentProject/1.0" } }
    );
    if (response.data.status !== 1) {
      return res.status(404).json({ message: "Barcode not found in Open Food Facts" });
    }
    const item = response.data.product || {};
    res.json({
      barcode: req.params.barcode,
      name: item.product_name || item.product_name_en || "",
      brand: item.brands || "",
      category: item.categories || "",
      image: item.image_front_url || item.image_url || "",
      ingredients: item.ingredients_text || "",
      source: "Open Food Facts",
      note: "Selling price, store stock and expiry date must be entered by the store admin."
    });
  } catch {
    res.status(502).json({ message: "Food information service is unavailable. Try again later." });
  }
});

export default router;
