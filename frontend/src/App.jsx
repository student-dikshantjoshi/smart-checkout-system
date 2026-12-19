import { useEffect, useRef, useState } from "react";
import axios from "axios";
import Quagga from "@ericblade/quagga2";
import {
  LayoutDashboard, Package, ShoppingCart, Plus, Search, Trash2,
  Pencil, ScanLine, Camera, CameraOff, RefreshCw, X, CheckCircle2,
  AlertCircle, Boxes, IndianRupee, Barcode
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const money = (n) => `₹${Number(n || 0).toFixed(2)}`;
const blank = { barcode: "", name: "", brand: "", category: "Other", price: "", quantity: "", expiryDate: "", image: "" };


function Scanner({ onDetected, onClose }) {
  const host = useRef(null);
  const callbackRef = useRef(onDetected);
  const [cameraError, setCameraError] = useState("");

  // Keep the latest detection callback without restarting the camera.
  useEffect(() => {
    callbackRef.current = onDetected;
  }, [onDetected]);

  useEffect(() => {
    let active = true;
    let detectionHandler;

    if (!host.current) return;

    const config = {
      inputStream: {
        type: "LiveStream",
        target: host.current,
        constraints: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      },
      decoder: {
        readers: [
          "ean_reader",
          "ean_8_reader",
          "upc_reader",
          "upc_e_reader"
        ]
      },
      locate: true
    };

    Quagga.init(config, (err) => {
      if (!active) return;

      if (err) {
        console.error("Camera initialization error:", err);
        setCameraError(
          err.name === "NotAllowedError"
            ? "Camera permission denied. Allow camera access in Chrome settings."
            : "Unable to start camera. Check camera connection and permissions."
        );
        return;
      }

      detectionHandler = (result) => {
        const code = result?.codeResult?.code;

        if (code && active) {
          active = false;
          callbackRef.current(code);
        }
      };

      Quagga.onDetected(detectionHandler);

      try {
        Quagga.start();
      } catch (error) {
        console.error("Camera start error:", error);
        setCameraError("Could not start the barcode scanner.");
      }
    });

    return () => {
      active = false;

      if (detectionHandler) {
        Quagga.offDetected(detectionHandler);
      }

      try {
        Quagga.stop();
      } catch (error) {
        console.log("Scanner cleanup:", error);
      }
    };
  }, []);

  return (
    <div className="scanner-wrap">
      <div ref={host} className="scanner-video" />

      {cameraError && (
        <div className="alert danger">
          <AlertCircle size={18} />
          {cameraError}
        </div>
      )}

      <button
        className="button secondary"
        onClick={onClose}
      >
        <CameraOff size={16} />
        Close scanner
      </button>
    </div>
  );
}


export default function App() {
  const [page, setPage] = useState("admin");
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [barcode, setBarcode] = useState("");
  const [cart, setCart] = useState([]);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [foodResult, setFoodResult] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadProducts = async () => {
    try {
      const { data } = await axios.get(`${API}/products`);
      setProducts(data);
      setError("");
    } catch {
      setError("Cannot reach backend. Start the backend server and check MongoDB connection.");
    }
  };
  useEffect(() => { loadProducts(); }, []);

  const updateForm = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const saveProduct = async (e) => {
    e.preventDefault();
    setNotice(""); setError("");
    try {
      const payload = { ...form, price: Number(form.price), quantity: Number(form.quantity), expiryDate: form.expiryDate || null };
      if (editing) await axios.put(`${API}/products/${editing}`, payload);
      else await axios.post(`${API}/products`, payload);
      setForm(blank); setEditing(null); setNotice(editing ? "Product updated." : "Product added.");
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save product.");
    }
  };
  const editProduct = (p) => {
    setEditing(p._id);
    setForm({ barcode: p.barcode, name: p.name, brand: p.brand || "", category: p.category || "Other",
      price: p.price, quantity: p.quantity, expiryDate: p.expiryDate ? p.expiryDate.slice(0,10) : "", image: p.image || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const deleteProduct = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try { await axios.delete(`${API}/products/${id}`); setNotice("Product deleted."); await loadProducts(); }
    catch (err) { setError(err.response?.data?.message || "Could not delete product."); }
  };
  const lookupBarcode = async (code) => {
    const clean = String(code || "").trim();
    if (!clean) return;
    setBarcode(clean); setFoodResult(null); setNotice(""); setError(""); setBusy(true);
    try {
      const { data } = await axios.get(`${API}/products/${encodeURIComponent(clean)}`);
      addToCart(data);
      setNotice(`${data.name} added to cart.`);
    } catch (err) {
      if (err.response?.status === 404) {
        try {
          const { data } = await axios.get(`${API}/products/food/${encodeURIComponent(clean)}`);
          setFoodResult(data);
          setNotice("Food API found this item, but it is not in your store catalogue. Ask the admin to add its price and stock.");
        } catch (foodErr) {
          setError(foodErr.response?.data?.message || "Product was not found.");
        }
      } else setError("Could not look up barcode. Check the backend.");
    } finally { setBusy(false); }
  };
  const addToCart = (p) => {
    if (Number(p.quantity) < 1) { setError("This product is out of stock."); return; }
    setCart((old) => {
      const found = old.find((x) => x._id === p._id);
      if (found) return old.map((x) => x._id === p._id ? { ...x, cartQty: Math.min(x.cartQty + 1, p.quantity) } : x);
      return [...old, { ...p, cartQty: 1 }];
    });
  };
  const changeQty = (id, amount) => setCart((old) => old.map((p) => p._id === id
    ? { ...p, cartQty: Math.max(1, Math.min(p.cartQty + amount, p.quantity)) } : p));
  const removeCart = (id) => setCart((old) => old.filter((p) => p._id !== id));
  const total = cart.reduce((sum, p) => sum + p.price * p.cartQty, 0);
  const filtered = products.filter((p) => `${p.name} ${p.barcode} ${p.brand}`.toLowerCase().includes(search.toLowerCase()));
  const useFoodDetails = () => {
    if (!foodResult) return;
    setForm({ ...blank, barcode: foodResult.barcode, name: foodResult.name, brand: foodResult.brand,
      category: foodResult.category || "Food", image: foodResult.image });
    setEditing(null); setPage("admin"); setNotice("Food API details copied into the product form. Enter store price and stock.");
  };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><Barcode/></div><div><strong>SmartCheckout</strong><small>Retail management</small></div></div>
      <div className="nav-label">WORKSPACE</div>
      <button className={`nav-link ${page === "admin" ? "active" : ""}`} onClick={() => setPage("admin")}><LayoutDashboard size={18}/> Admin Dashboard</button>
      <button className={`nav-link ${page === "checkout" ? "active" : ""}`} onClick={() => setPage("checkout")}><ShoppingCart size={18}/> Customer Checkout</button>
      <div className="sidebar-bottom"><span className="status-dot"/> Local development project</div>
    </aside>

    <main className="main">
      <header className="topbar"><div><span className="eyebrow">SMART CHECKOUT SYSTEM</span><h1>{page === "admin" ? "Admin Dashboard" : "Customer Checkout"}</h1></div>
        <div className="top-actions"><span className="live-pill"><span className="status-dot"/> Store workspace</span><button className="icon-button" title="Refresh products" onClick={loadProducts}><RefreshCw size={18}/></button></div>
      </header>

      {notice && <div className="alert success"><CheckCircle2 size={18}/>{notice}<button onClick={() => setNotice("")}><X size={16}/></button></div>}
      {error && <div className="alert danger"><AlertCircle size={18}/>{error}<button onClick={() => setError("")}><X size={16}/></button></div>}

      {page === "admin" ? <>
        <section className="stats-grid">
          <div className="stat-card"><div className="stat-icon purple"><Package/></div><span>Total products</span><strong>{products.length}</strong></div>
          <div className="stat-card"><div className="stat-icon blue"><Boxes/></div><span>Total stock units</span><strong>{products.reduce((n,p)=>n+Number(p.quantity),0)}</strong></div>
          <div className="stat-card"><div className="stat-icon green"><IndianRupee/></div><span>Catalogue value</span><strong>{money(products.reduce((n,p)=>n+p.price*p.quantity,0))}</strong></div>
        </section>
        <section className="content-grid">
          <div className="panel">
            <div className="panel-heading"><div><h2>{editing ? "Edit product" : "Add a product"}</h2><p>Enter product and inventory details.</p></div><span className="heading-icon"><Plus size={18}/></span></div>
            <form className="product-form" onSubmit={saveProduct}>
              <label>Barcode number<input name="barcode" value={form.barcode} onChange={updateForm} placeholder="e.g. 8901234567890" required/></label>
              <label>Product name<input name="name" value={form.name} onChange={updateForm} placeholder="Product name" required/></label>
              <div className="form-row"><label>Brand<input name="brand" value={form.brand} onChange={updateForm} placeholder="Brand"/></label><label>Category<input name="category" value={form.category} onChange={updateForm} placeholder="Category"/></label></div>
              <div className="form-row"><label>Selling price (₹)<input name="price" type="number" min="0" step="0.01" value={form.price} onChange={updateForm} placeholder="0.00" required/></label><label>Stock quantity<input name="quantity" type="number" min="0" step="1" value={form.quantity} onChange={updateForm} placeholder="0" required/></label></div>
              <div className="form-row"><label>Expiry date<input name="expiryDate" type="date" value={form.expiryDate} onChange={updateForm}/></label><label>Image URL<input name="image" value={form.image} onChange={updateForm} placeholder="https://..."/></label></div>
              <div className="form-actions"><button className="button primary" type="submit"><Plus size={16}/>{editing ? "Update product" : "Save product"}</button>{editing && <button className="button secondary" type="button" onClick={()=>{setEditing(null);setForm(blank);}}>Cancel</button>}</div>
            </form>
          </div>
          <div className="panel product-panel">
            <div className="panel-heading"><div><h2>Product catalogue</h2><p>Products stored in MongoDB.</p></div><span className="count-pill">{products.length} items</span></div>
            <div className="search-box"><Search size={17}/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search name, brand or barcode..."/></div>
            <div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>BARCODE</th><th>PRICE</th><th>STOCK</th><th>ACTIONS</th></tr></thead>
              <tbody>{filtered.map((p)=><tr key={p._id}><td><div className="product-name">{p.image ? <img src={p.image} alt=""/> : <span className="product-placeholder"><Package size={16}/></span>}<div><b>{p.name}</b><small>{p.brand || p.category}</small></div></div></td><td className="mono">{p.barcode}</td><td>{money(p.price)}</td><td><span className={`stock ${p.quantity < 5 ? "low" : ""}`}>{p.quantity}</span></td><td><div className="row-actions"><button className="icon-button" title="Edit" onClick={()=>editProduct(p)}><Pencil size={16}/></button><button className="icon-button delete" title="Delete" onClick={()=>deleteProduct(p._id)}><Trash2 size={16}/></button></div></td></tr>)}
              {filtered.length === 0 && <tr><td colSpan="5" className="empty">No products found. Add your first product.</td></tr>}</tbody></table></div>
          </div>
        </section>
      </> : <section className="checkout-grid">
        <div className="panel scan-panel">
          <div className="panel-heading"><div><h2>Scan a product</h2><p>Scan the barcode or enter its number manually.</p></div><span className="heading-icon"><ScanLine/></span></div>
          <form className="scan-form" onSubmit={(e)=>{e.preventDefault();lookupBarcode(barcode);}}>
            <label>Product barcode</label><div className="scan-input"><Barcode size={20}/><input value={barcode} onChange={(e)=>setBarcode(e.target.value)} placeholder="Enter barcode number..."/><button className="button primary" disabled={busy}>{busy ? "Searching..." : "Search"}</button></div>
          </form>
          <button className="button secondary camera-button" onClick={()=>setScannerOpen(!scannerOpen)}>{scannerOpen ? <CameraOff size={17}/> : <Camera size={17}/>} {scannerOpen ? "Close camera" : "Open barcode camera"}</button>
          {scannerOpen && <Scanner onDetected={(code)=>{setScannerOpen(false);lookupBarcode(code);}} onClose={()=>setScannerOpen(false)}/>}
          {foodResult && <div className="food-result"><div className="food-result-head">{foodResult.image && <img src={foodResult.image} alt=""/>}<div><b>{foodResult.name || "Food product"}</b><small>{foodResult.brand}</small></div></div><p>{foodResult.note}</p><button className="button primary" onClick={useFoodDetails}>Use details in Admin form</button></div>}
          <div className="hint"><AlertCircle size={16}/> Products must exist in your store catalogue with a price and available stock before checkout.</div>
        </div>
        <div className="panel cart-panel">
          <div className="panel-heading"><div><h2>Shopping cart</h2><p>{cart.reduce((n,p)=>n+p.cartQty,0)} items selected</p></div><span className="heading-icon"><ShoppingCart/></span></div>
          <div className="cart-list">{cart.map((p)=><div className="cart-item" key={p._id}><div className="cart-product"><b>{p.name}</b><small>{money(p.price)} each</small></div><div className="qty-control"><button onClick={()=>changeQty(p._id,-1)}>-</button><span>{p.cartQty}</span><button onClick={()=>changeQty(p._id,1)}>+</button></div><strong>{money(p.price*p.cartQty)}</strong><button className="icon-button delete" onClick={()=>removeCart(p._id)}><Trash2 size={16}/></button></div>)}
            {cart.length === 0 && <div className="cart-empty"><ShoppingCart size={32}/><b>Your cart is empty</b><span>Scan a product to begin checkout.</span></div>}</div>
          <div className="bill"><div><span>Subtotal</span><b>{money(total)}</b></div><div><span>Tax</span><b>{money(0)}</b></div><div className="grand-total"><span>Total amount</span><strong>{money(total)}</strong></div><button className="button primary checkout-button" disabled={!cart.length} onClick={()=>{window.alert(`Demo checkout complete. Total: ${money(total)}. No real payment was taken.`);setCart([]);}}>Complete demo checkout</button><small className="demo-note">Demo only — no real payment is processed.</small></div>
        </div>
      </section>}
      <footer>Smart Checkout System <span>•</span> React · Express · MongoDB · Open Food Facts</footer>
    </main>
  </div>;
}
