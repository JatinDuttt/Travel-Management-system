import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";

const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
const date = (value) => value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
const dateTime = (value) => value ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "Never";
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const photo = (place, kind = "travel") => `https://images.unsplash.com/${place}?auto=format&fit=crop&w=1000&q=85`;
const places = {
  Goa: "photo-1512343879784-a960bf40e7f2", Jaipur: "photo-1599661046827-dacff0c0f09a", Kerala: "photo-1602216056096-3b40cc0c9944",
  Manali: "photo-1626621341517-bbf3d9990a23", Ladakh: "photo-1518005020951-eccb494ad742", Udaipur: "photo-1567157577867-05ccb1388e66",
  Mumbai: "photo-1570168007204-dfb528c6958f", Delhi: "photo-1587474260584-136574528ed5", default: "photo-1464822759023-fed622ff2c3b",
};
const imageFor = (placeName) => photo(places[placeName] || places.default);

function useAuth() {
  const [auth, setAuth] = useState(() => { try { return JSON.parse(localStorage.getItem("travel-auth")); } catch { return null; } });
  const save = (value) => { setAuth(value); try { value ? localStorage.setItem("travel-auth", JSON.stringify(value)) : localStorage.removeItem("travel-auth"); } catch {} };
  return [auth, save];
}

export default function App() {
  const [auth, setAuth] = useAuth();
  const [view, setView] = useState("trips");
  const [toast, setToast] = useState(null);
  const notify = (message, type = "ok") => setToast({ message, type });
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(null), 3600); return () => clearTimeout(timer); }, [toast]);
  const call = useCallback((path, options) => api(path, { ...options, token: auth?.token }).catch((error) => { if (error.status === 401 && auth) setAuth(null); throw error; }), [auth?.token]);
  const admin = auth?.role === "ADMIN";
  const navigate = (next) => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const tabs = [["trips", "Explore trips"], ["hotels", "Hotels"], ...(auth && !admin ? [["bookings", "My bookings"]] : []), ...(admin ? [["admin", "Manage"]] : [])];
  return <div className="app-shell">
    <header className="site-header"><a href="#home" className="brand" onClick={(e) => { e.preventDefault(); navigate("trips"); }}><span className="brand-mark">✳</span> roam<span className="brand-dot">.</span></a>
      <nav className="main-nav" aria-label="Main navigation">{tabs.map(([key, label]) => <button key={key} className={view === key ? "nav-link active" : "nav-link"} onClick={() => navigate(key)}>{label}</button>)}</nav>
      <div className="header-actions">{auth ? <><span className="welcome">Hi, {auth.name || auth.email.split("@")[0]}</span><button className="button button-outline button-small" onClick={() => { setAuth(null); navigate("trips"); notify("You have been logged out."); }}>Log out</button></> : <><button className="button button-text" onClick={() => navigate("login")}>Log in</button><button className="button button-dark button-small" onClick={() => navigate("register")}>Sign up</button></>}</div>
    </header>
    <main>
      {view === "trips" && <Trips call={call} auth={auth} notify={notify} admin={admin} goLogin={() => navigate("login")} />}
      {view === "hotels" && <Hotels call={call} auth={auth} notify={notify} admin={admin} goLogin={() => navigate("login")} />}
      {view === "bookings" && auth && <MyBookings call={call} notify={notify} />}
      {view === "login" || view === "register" ? <AuthForm mode={view} setMode={navigate} done={(a) => { setAuth(a); navigate("trips"); notify("Welcome to roam!"); }} notify={notify} /> : null}
      {view === "admin" && admin && <Admin call={call} notify={notify} />}
    </main>
    <footer className="site-footer"><a href="#home" className="brand"><span className="brand-mark">✳</span> roam<span className="brand-dot">.</span></a><span>Find your somewhere.</span><span>Thoughtful trips, memorable stays.</span></footer>
    {toast && <div className={`toast ${toast.type}`} role="status" aria-live="polite">{toast.message}</div>}
  </div>;
}

function Trips({ call, auth, notify, admin, goLogin }) {
  const [query, setQuery] = useState(""); const [max, setMax] = useState(""); const [items, setItems] = useState(null); const [hasSearched, setHasSearched] = useState(false); const [searchError, setSearchError] = useState(""); const [searching, setSearching] = useState(false); const requestId = useRef(0); const resultsRef = useRef(null);
  const load = useCallback(async (destination = query, budget = max) => {
    const id = ++requestId.current;
    const params = new URLSearchParams({ destination: destination.trim(), size: 30, sort: "startDate,asc" });
    if (budget) params.set("maxPrice", budget);
    setSearching(true); setSearchError("");
    try {
      const data = await call(`/api/packages?${params}`);
      if (id === requestId.current) setItems(data.content || []);
    } catch (error) {
      if (id === requestId.current) {
        setItems([]);
        const offline = error instanceof TypeError || /failed to fetch|networkerror/i.test(error.message);
        setSearchError(offline ? "We can’t reach the trip service. Start the backend and database, then try again." : error.message);
      }
    } finally { if (id === requestId.current) setSearching(false); }
  }, [call, query, max]);
  const submitSearch = async (event) => { event.preventDefault(); setHasSearched(true); await load(); resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  return <>
    <section className="hero"><div className="hero-photo"><img className="hero-image" src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=2200&q=90" alt="" fetchPriority="high" decoding="async" /></div><div className="hero-content"><p className="eyebrow"><span /> YOUR NEXT CHAPTER STARTS HERE</p><h1>Go where you<br /><em>feel most alive.</em></h1><p className="hero-copy">Little escapes, big adventures, and the stays that make them unforgettable.</p>
      <form className="search-panel" onSubmit={submitSearch}><label><span className="search-icon">⌕</span><span className="search-field"><small>DESTINATION</small><input aria-label="Search destination" placeholder="Where do you want to go?" value={query} onChange={(e) => setQuery(e.target.value)} /></span></label><span className="search-divider" /><label><span className="search-icon">₹</span><span className="search-field"><small>YOUR BUDGET</small><input aria-label="Maximum price" type="number" min="0" placeholder="Any price" value={max} onChange={(e) => setMax(e.target.value)} /></span></label><button className="button button-dark search-button" type="submit" disabled={searching}>{searching ? "Searching…" : <>Find a trip <span>↗</span></>}</button></form>
      <div className="popular"><span>Popular:</span>{["Goa", "Jaipur", "Kerala", "Manali", "Ladakh"].map((placeName) => <button key={placeName} className={query.toLowerCase() === placeName.toLowerCase() ? "tag selected" : "tag"} onClick={() => setQuery(query === placeName ? "" : placeName)}>{placeName}</button>)}</div></div><div className="hero-caption">CURATED FOR THE CURIOUS <span>✳</span></div></section>
      <section className="section-wrap" ref={resultsRef}><div className="section-heading"><div><p className="eyebrow eyebrow-dark">A LITTLE INSPIRATION</p><h2>Somewhere <em>special.</em></h2></div><p className="section-note">From slow mornings by the sea<br />to once-in-a-lifetime mountain air.</p></div>
      {!hasSearched ? <div className="empty-state ready-state"><span className="empty-mark">✳</span><div><h3>Your next getaway starts here.</h3><p>Choose a destination or budget above, then select <strong>Find a trip</strong> to see what is waiting for you.</p></div></div> : searchError ? <div className="empty-state empty-results service-error"><span className="empty-mark">!</span><div><h3>We couldn’t load trips.</h3><p>{searchError}</p><div className="empty-actions"><button className="button button-dark" onClick={load}>Try again ↗</button><span className="service-hint">Local API: http://localhost:8081</span></div></div></div> : items === null || searching ? <div className="empty-state loading-state"><span className="empty-mark">✳</span><span>{searching ? "Searching for your next escape…" : "Finding the good stuff…"}</span></div> : items.length === 0 ? <div className="empty-state empty-results"><span className="empty-mark">⌖</span><div><h3>No trips found this time.</h3><p>Try a different destination or open up your budget. Your next favourite place is out there.</p><div className="empty-actions"><button className="button button-dark" onClick={() => { setQuery(""); setMax(""); load("", ""); }}>Show all trips ↗</button><button className="empty-link" onClick={() => { setQuery("Goa"); setMax(""); load("Goa", ""); }}>Try Goa instead</button></div></div></div> : <><p className="result-count">{items.length} curated {items.length === 1 ? "trip" : "trips"}</p><div className="travel-grid">{items.map((trip, i) => <TripCard key={trip.id} trip={trip} auth={auth} notify={notify} admin={admin} reload={load} goLogin={goLogin} index={i} />)}</div></>}
      <div className="trust-strip"><div><b>✦</b><span><strong>Handpicked getaways</strong><small>Places worth the journey</small></span></div><div><b>♡</b><span><strong>Easy, secure booking</strong><small>Your next trip in a few clicks</small></span></div><div><b>◎</b><span><strong>Made for memories</strong><small>Come back with a good story</small></span></div></div>
    </section>
  </>;
}

function TripCard({ trip, auth, notify, admin, reload, goLogin, index }) {
  const [count, setCount] = useState(1); const sold = trip.availableSeats < 1;
  const book = async () => { if (!auth) return goLogin(); try { await api("/api/bookings", { method: "POST", token: auth.token, body: { packageId: trip.id, travelers: count } }); notify(`You're going to ${trip.destination}!`); reload(); } catch (e) { notify(e.message, "error"); } };
  const remove = async () => { if (!window.confirm(`Delete ${trip.name}?`)) return; try { await api(`/api/packages/${trip.id}`, { method: "DELETE", token: auth?.token }); notify("Trip removed."); reload(); } catch (e) { notify(e.message, "error"); } };
  const destinationImage = imageFor(trip.destination);
  return <article className="trip-card"><div className="trip-image"><img src={destinationImage} alt={`${trip.destination} landscape`} loading={index > 2 ? "lazy" : "eager"} onError={(e) => { e.currentTarget.src = imageFor(""); }} /><span className="image-label">✳ {trip.destination}</span>{trip.availableSeats <= 3 && !sold && <span className="availability">Only {trip.availableSeats} left</span>}{sold && <span className="availability sold-label">Fully booked</span>}</div><div className="trip-content"><div className="trip-meta"><span>◷ {date(trip.startDate)}</span><span>⌖ {trip.destination}</span></div><h3>{trip.name}</h3><p className="trip-description">{trip.description || `A thoughtfully planned escape through the beautiful landscapes of ${trip.destination}.`}</p><div className="trip-bottom"><div className="trip-price">{money(trip.price)}<small> / person</small></div><div className="trip-action">{!sold && <select aria-label={`Travellers for ${trip.name}`} value={count} onChange={(e) => setCount(Number(e.target.value))}>{Array.from({ length: Math.min(10, trip.availableSeats) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} {i === 0 ? "guest" : "guests"}</option>)}</select>}<button className="button button-dark" disabled={sold} onClick={book}>{sold ? "Sold out" : "Book trip ↗"}</button></div></div>{admin && <button className="admin-delete" onClick={remove}>Remove listing</button>}</div></article>;
}

function Hotels({ call, auth, notify, admin, goLogin }) {
  const [query, setQuery] = useState(""); const [items, setItems] = useState(null);
  const load = useCallback(() => call(`/api/hotels?${new URLSearchParams({ city: query, size: 30 })}`).then((d) => setItems(d.content || [])).catch((e) => { setItems([]); notify(e.message, "error"); }), [call, query]);
  useEffect(() => { const t = setTimeout(load, 180); return () => clearTimeout(t); }, [load]);
  return <section className="section-wrap hotel-page"><div className="section-heading"><div><p className="eyebrow eyebrow-dark">STAY A LITTLE LONGER</p><h2>Rest easy, <em>anywhere.</em></h2></div><p className="section-note">Find a welcoming place to land<br />after a day well spent.</p></div><div className="hotel-search"><span>⌕</span><input aria-label="Search hotels by city" placeholder="Search by city, e.g. Jaipur" value={query} onChange={(e) => setQuery(e.target.value)} /></div>{items === null ? <div className="empty-state">Finding lovely places to stay…</div> : items.length === 0 ? <div className="empty-state">No stays found in that city. Try somewhere else.</div> : <div className="travel-grid">{items.map((hotel, i) => <HotelCard key={hotel.id} hotel={hotel} auth={auth} notify={notify} admin={admin} reload={load} goLogin={goLogin} index={i} />)}</div>}</section>;
}

function HotelCard({ hotel, auth, notify, admin, reload, goLogin, index }) {
  const [checkIn, setIn] = useState(""); const [checkOut, setOut] = useState(""); const [rooms, setRooms] = useState(1);
  const book = async () => { if (!auth) return goLogin(); if (!checkIn || !checkOut || checkOut <= checkIn) return notify("Choose a check-out date after check-in.", "error"); try { const result = await api("/api/hotel-bookings", { method: "POST", token: auth.token, body: { hotelId: hotel.id, checkIn, checkOut, rooms } }); notify(`Stay booked at ${hotel.name} for ${money(result.totalPrice)}.`); } catch (e) { notify(e.message, "error"); } };
  const remove = async () => { if (!window.confirm(`Delete ${hotel.name}?`)) return; try { await api(`/api/hotels/${hotel.id}`, { method: "DELETE", token: auth?.token }); notify("Hotel removed."); reload(); } catch (e) { notify(e.message, "error"); } };
  return <article className="trip-card hotel-card"><div className="trip-image"><img src={imageFor(hotel.city)} alt={`${hotel.city} destination`} loading={index > 2 ? "lazy" : "eager"} /><span className="image-label">⌖ {hotel.city}</span></div><div className="trip-content"><div className="trip-meta"><span>✦ Guest favorite</span><span>{hotel.rooms} rooms</span></div><h3>{hotel.name}</h3><div className="dates"><label>Check-in<input type="date" min={today()} value={checkIn} onChange={(e) => { setIn(e.target.value); if (checkOut && checkOut <= e.target.value) setOut(""); }} /></label><label>Check-out<input type="date" min={checkIn || today()} value={checkOut} onChange={(e) => setOut(e.target.value)} /></label></div><div className="trip-bottom"><div className="trip-price">{money(hotel.pricePerNight)}<small> / night</small></div><div className="trip-action"><select aria-label="Rooms" value={rooms} onChange={(e) => setRooms(Number(e.target.value))}>{Array.from({ length: Math.min(5, hotel.rooms) }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1} {i === 0 ? "room" : "rooms"}</option>)}</select><button className="button button-dark" onClick={book}>Book stay ↗</button></div></div>{admin && <button className="admin-delete" onClick={remove}>Remove listing</button>}</div></article>;
}

function AuthForm({ mode, setMode, done, notify }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" }); const [busy, setBusy] = useState(false);
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => { e.preventDefault(); setBusy(true); try { const result = await api(`/api/auth/${mode}`, { method: "POST", body: mode === "login" ? { email: form.email, password: form.password } : form }); done({ token: result.token, role: result.role, email: form.email.toLowerCase(), name: form.name }); } catch (error) { notify(error.message, "error"); } finally { setBusy(false); } };
  return <section className="auth-layout"><div className="auth-photo"><p>THE WORLD IS<br /><em>closer than it feels.</em></p><span>TAKE THE SCENIC ROUTE</span></div><form className="auth-form" onSubmit={submit}><p className="eyebrow eyebrow-dark">A GOOD PLACE TO BEGIN</p><h1>{mode === "login" ? "Welcome back." : "Come on in."}</h1><p className="auth-copy">{mode === "login" ? "Your next great trip is waiting." : "Make room for a little more adventure."}</p>{mode === "register" && <label>Your name<input autoComplete="name" required value={form.name} onChange={update("name")} /></label>}<label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={update("email")} /></label><label>Password<input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : 1} required value={form.password} onChange={update("password")} /></label><button className="button button-dark auth-submit" disabled={busy}>{busy ? "One moment…" : mode === "login" ? "Log in ↗" : "Create account ↗"}</button><p className="auth-switch">{mode === "login" ? "New around here?" : "Already part of the journey?"} <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Sign up" : "Log in"}</button></p></form></section>;
}

function MyBookings({ call, notify }) {
  const [trips, setTrips] = useState(null); const [stays, setStays] = useState(null);
  const load = useCallback(() => { call("/api/bookings/my").then(setTrips).catch(() => setTrips([])); call("/api/hotel-bookings/my").then(setStays).catch(() => setStays([])); }, [call]);
  useEffect(() => { load(); }, [load]);
  const cancel = async (path, id) => { try { await call(`${path}/${id}`, { method: "DELETE" }); notify("Booking cancelled."); load(); } catch (e) { notify(e.message, "error"); } };
  return <section className="section-wrap booking-page"><p className="eyebrow eyebrow-dark">YOUR TRAVEL JOURNAL</p><h1 className="booking-title">Your bookings.</h1><p className="section-note">All your plans, gathered in one place.</p><h2 className="booking-subtitle">Trips</h2>{trips === null ? <div className="empty-state">Loading your trips…</div> : trips.length === 0 ? <p className="muted">No trips booked yet. Your next story starts in Explore.</p> : <div className="booking-list">{trips.map((b) => <BookingRow key={`t${b.id}`} booking={b} title={b.travelPackage.name} detail={`${b.travelers} traveller${b.travelers === 1 ? "" : "s"} · ${date(b.travelPackage.startDate)}`} cancel={() => cancel("/api/bookings", b.id)} />)}</div>}<h2 className="booking-subtitle">Hotel stays</h2>{stays === null ? <div className="empty-state">Loading your stays…</div> : stays.length === 0 ? <p className="muted">No hotel stays booked yet.</p> : <div className="booking-list">{stays.map((b) => <BookingRow key={`h${b.id}`} booking={b} title={b.hotel.name} detail={`${b.hotel.city} · ${date(b.checkIn)} – ${date(b.checkOut)} · ${b.rooms} room${b.rooms === 1 ? "" : "s"}`} cancel={() => cancel("/api/hotel-bookings", b.id)} />)}</div>}</section>;
}
function BookingRow({ booking, title, detail, cancel }) { return <article className="booking-row"><div><h3>{title}</h3><p>{detail}</p><span className={booking.status === "CONFIRMED" ? "status confirmed" : "status cancelled"}>{booking.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}</span></div><div className="booking-cost"><strong>{money(booking.totalPrice)}</strong>{booking.status === "CONFIRMED" && <button className="button button-outline button-small" onClick={cancel}>Cancel booking</button>}</div></article>; }

function Admin({ call, notify }) {
  const [kind, setKind] = useState("trip");
  const [form, setForm] = useState({ name: "", destination: "", price: "", startDate: "", availableSeats: "", description: "", city: "", pricePerNight: "", rooms: "" });
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [users, tripBookings, hotelBookings] = await Promise.all([
        call("/api/users"), call("/api/bookings"), call("/api/hotel-bookings"),
      ]);
      const bookings = [
        ...tripBookings.map((b) => ({
          ...b, kind: "Trip", itemName: b.travelPackage.name, place: b.travelPackage.destination,
          detail: b.travelers + " traveller" + (b.travelers === 1 ? "" : "s") + " · departure " + date(b.travelPackage.startDate),
        })),
        ...hotelBookings.map((b) => ({
          ...b, kind: "Hotel", itemName: b.hotel.name, place: b.hotel.city,
          detail: date(b.checkIn) + " – " + date(b.checkOut) + " · " + b.rooms + " room" + (b.rooms === 1 ? "" : "s"),
        })),
      ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      setDashboard({ users, bookings });
      setError("");
    } catch (e) {
      setError(e.message || "Could not load account and booking data.");
    } finally { setLoading(false); }
  }, [call]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);
  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const isTrip = kind === "trip";
    const body = isTrip
      ? { name: form.name, destination: form.destination, price: Number(form.price), startDate: form.startDate, availableSeats: Number(form.availableSeats), description: form.description }
      : { name: form.name, city: form.city, pricePerNight: Number(form.pricePerNight), rooms: Number(form.rooms) };
    try {
      await call(isTrip ? "/api/packages" : "/api/hotels", { method: "POST", body });
      notify((isTrip ? "Trip" : "Hotel") + " listing added.");
      setForm({ name: "", destination: "", price: "", startDate: "", availableSeats: "", description: "", city: "", pricePerNight: "", rooms: "" });
    } catch (e) { notify(e.message, "error"); }
  };

  const customers = (dashboard?.users || []).filter((u) => u.role !== "ADMIN");
  const bookings = dashboard?.bookings || [];
  const activeBookings = bookings.filter((b) => b.status === "CONFIRMED");
  const customerRows = customers.map((u) => {
    const own = bookings.filter((b) => b.userEmail === u.email);
    const tripCount = own.filter((b) => b.kind === "Trip").length;
    const hotelCount = own.filter((b) => b.kind === "Hotel").length;
    return { ...u, tripCount, hotelCount, totalBookings: own.length, confirmedValue: own.filter((b) => b.status === "CONFIRMED").reduce((sum, b) => sum + Number(b.totalPrice || 0), 0) };
  });
  const bookedCount = customerRows.filter((u) => u.totalBookings > 0).length;
  const needle = query.trim().toLowerCase();
  const visibleCustomers = customerRows.filter((u) => !needle || [u.name, u.email].join(" ").toLowerCase().includes(needle));
  const visibleBookings = bookings.filter((b) => (status === "ALL" || b.status === status)
    && (!needle || [b.id, b.userEmail, b.kind, b.itemName, b.place].join(" ").toLowerCase().includes(needle)));

  return <section className="section-wrap admin-page">
    <div className="admin-heading">
      <div><p className="eyebrow eyebrow-dark">ADMIN DASHBOARD</p><h1 className="booking-title">Customers & bookings.</h1><p className="section-note">Account totals and every trip and hotel reservation. Data refreshes automatically every 30 seconds.</p></div>
      <button className="button button-outline" onClick={load} disabled={loading}>{loading ? "Refreshing…" : "Refresh data ↻"}</button>
    </div>
    {error && <div className="admin-error" role="alert"><span>{error}</span><button className="button button-outline button-small" onClick={load}>Retry</button></div>}
    <div className="dashboard-stats">
      <div className="dashboard-stat"><span>Customer accounts</span><strong>{loading && !dashboard ? "…" : customers.length}</strong><small>Registered customer profiles</small></div>
      <div className="dashboard-stat"><span>Customers who booked</span><strong>{loading && !dashboard ? "…" : bookedCount}</strong><small>{customers.length - bookedCount} have not booked yet</small></div>
      <div className="dashboard-stat"><span>Trip bookings</span><strong>{loading && !dashboard ? "…" : bookings.filter((b) => b.kind === "Trip").length}</strong><small>Confirmed and cancelled</small></div>
      <div className="dashboard-stat"><span>Hotel bookings</span><strong>{loading && !dashboard ? "…" : bookings.filter((b) => b.kind === "Hotel").length}</strong><small>Confirmed and cancelled</small></div>
      <div className="dashboard-stat"><span>Confirmed booking value</span><strong>{loading && !dashboard ? "…" : money(activeBookings.reduce((sum, b) => sum + Number(b.totalPrice || 0), 0))}</strong><small>{activeBookings.length} active bookings</small></div>
    </div>

    <div className="admin-data-section">
      <div className="admin-section-heading"><div><p className="eyebrow eyebrow-dark">CUSTOMER ACCOUNTS</p><h2>Who’s travelling?</h2></div><span className="admin-total">{visibleCustomers.length} customers</span></div>
      <div className="admin-tools"><input aria-label="Search customers and bookings" placeholder="Search customers, email, trip or hotel…" value={query} onChange={(e) => setQuery(e.target.value)} /><span>Customer account details are refreshed every 30 seconds.</span></div>
      {loading && !dashboard ? <div className="empty-state">Loading customer accounts…</div> : visibleCustomers.length === 0 ? <div className="empty-state">{customers.length ? "No customer accounts match your search." : "No customer accounts yet. New signups will appear here."}</div> : <div className="table-wrap"><table className="data admin-data-table"><thead><tr><th>Customer</th><th>Email</th><th>Signed up</th><th>Last login</th><th>Trip bookings</th><th>Hotel bookings</th><th>All bookings</th><th>Confirmed value</th></tr></thead><tbody>{visibleCustomers.map((u) => <tr key={u.id}><td><strong>{u.name || "—"}</strong></td><td>{u.email}</td><td>{date(u.createdAt)}</td><td>{dateTime(u.lastLoginAt)}</td><td>{u.tripCount}</td><td>{u.hotelCount}</td><td><span className={u.totalBookings ? "pill" : "pill off"}>{u.totalBookings ? "Booked" : "No bookings"}</span></td><td>{money(u.confirmedValue)}</td></tr>)}</tbody></table></div>}
    </div>

    <div className="admin-data-section">
      <div className="admin-section-heading"><div><p className="eyebrow eyebrow-dark">RESERVATION HISTORY</p><h2>All trip & hotel bookings</h2></div><span className="admin-total">{visibleBookings.length} records</span></div>
      <div className="admin-tools"><span className="admin-search-label">Filter records using the search above</span><select aria-label="Filter booking status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">All statuses</option><option value="CONFIRMED">Confirmed</option><option value="CANCELLED">Cancelled</option></select></div>
      {loading && !dashboard ? <div className="empty-state">Loading booking records…</div> : visibleBookings.length === 0 ? <div className="empty-state">No bookings match this filter.</div> : <div className="table-wrap"><table className="data admin-data-table"><thead><tr><th>Booking</th><th>Customer</th><th>Trip / hotel</th><th>Details</th><th>Booked on</th><th>Total</th><th>Status</th></tr></thead><tbody>{visibleBookings.map((b) => <tr key={b.kind + b.id}><td>#{b.id}<br /><span className="admin-kind">{b.kind}</span></td><td>{b.userEmail}</td><td><strong>{b.itemName}</strong><br /><span className="muted">{b.place}</span></td><td>{b.detail}</td><td>{date(b.createdAt)}</td><td>{money(b.totalPrice)}</td><td><span className={b.status === "CONFIRMED" ? "pill" : "pill off"}>{b.status === "CONFIRMED" ? "Confirmed" : "Cancelled"}</span></td></tr>)}</tbody></table></div>}
    </div>

    <div className="admin-data-section">
      <div className="admin-section-heading"><div><p className="eyebrow eyebrow-dark">YOUR CATALOGUE</p><h2>Add a trip or hotel</h2></div></div>
      <form className="admin-form" onSubmit={submit}>
        <div className="seg"><button type="button" className={kind === "trip" ? "on" : ""} onClick={() => setKind("trip")}>A trip</button><button type="button" className={kind === "hotel" ? "on" : ""} onClick={() => setKind("hotel")}>A stay</button></div>
        <label>{kind === "trip" ? "Trip name" : "Hotel name"}<input required value={form.name} onChange={update("name")} /></label>
        <label>{kind === "trip" ? "Destination" : "City"}<input required value={kind === "trip" ? form.destination : form.city} onChange={update(kind === "trip" ? "destination" : "city")} /></label>
        {kind === "trip" ? <>
          <label>Price per traveller (₹)<input type="number" min="1" required value={form.price} onChange={update("price")} /></label>
          <label>Departure date<input type="date" min={today()} required value={form.startDate} onChange={update("startDate")} /></label>
          <label>Seats available<input type="number" min="0" required value={form.availableSeats} onChange={update("availableSeats")} /></label>
          <label>About this trip<input value={form.description} onChange={update("description")} /></label>
        </> : <>
          <label>Price per night (₹)<input type="number" min="1" required value={form.pricePerNight} onChange={update("pricePerNight")} /></label>
          <label>Rooms available<input type="number" min="1" required value={form.rooms} onChange={update("rooms")} /></label>
        </>}
        <button className="button button-dark">Add {kind === "trip" ? "trip" : "stay"} ↗</button>
      </form>
    </div>
  </section>;
}
