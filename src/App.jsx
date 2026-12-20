import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';

function App() {
  return (
    // Full width: the hero goes edge to edge under the fixed header, which it leaves room
    // for itself (hero.css). The other sections and the footer keep the 1280 px container
    // (max-w-7xl) until their own redesign.
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow bg-black">
        <Home />
      </main>
      <div className="w-full max-w-7xl mx-auto">
        <Footer />
      </div>
    </div>
  );
}

export default App;
