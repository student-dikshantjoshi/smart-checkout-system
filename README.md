# Smart Checkout System

A beginner-friendly MERN-style project with:
- React + Vite frontend
- Node.js + Express REST API
- MongoDB + Mongoose product storage
- Open Food Facts API lookup by barcode
- Quagga2 camera barcode scanner
- Admin product CRUD and customer cart/billing

## Requirements
- Node.js 18+
- MongoDB local instance or MongoDB Atlas connection string

## 1. Backend setup
Open a terminal:

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and set `MONGO_URI`. For local MongoDB:
`MONGO_URI=mongodb://127.0.0.1:27017/smart_checkout`

Start backend:
```bash
npm run dev
```
API runs at `http://localhost:5000`.

## 2. Frontend setup
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown in the terminal (usually `http://localhost:5173`).

## 3. How to use
1. Open **Admin**.
2. Add a product with a unique barcode, selling price and stock quantity.
3. Open **Customer Checkout**.
4. Enter the barcode or use the camera scanner.
5. Products saved in MongoDB are added to the cart; change quantities and checkout.

## Food API behaviour
If a barcode is not in your store database, the backend checks Open Food Facts.
If the external API finds the product, its public food details are shown. Open Food Facts does not provide your store's selling price or stock, so the product must be saved by the admin with a price before it can be purchased.

## API endpoints
- `GET /api/products` — list products
- `GET /api/products/:barcode` — find product by barcode
- `POST /api/products` — create product
- `PUT /api/products/:id` — update product
- `DELETE /api/products/:id` — delete product
- `GET /api/food/:barcode` — search Open Food Facts
- `GET /api/health` — server status

This is an educational demo. It does not process real payments or implement user authentication.
