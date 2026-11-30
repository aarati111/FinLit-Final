
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import HomeNavbar from "../../components/customer/HomeNavbar";
import HomeFooter from "../../components/customer/HomeFooter";

const TOPICS = ["Saving", "Investment", "Insurance", "Banking"];

const STATS = [
  { target: 500, label: "Books" },
  { target: 20, label: "Topics" },
  { target: 1000, label: "Readers" },
];

const CATEGORIES = [
  { icon: "bi-wallet2", title: "Personal finance", text: "Manage your money with confidence." },
  { icon: "bi-piggy-bank", title: "Saving", text: "Build habits and financial security." },
  { icon: "bi-graph-up-arrow", title: "Investment", text: "Understand basic concepts and strategies." },
  { icon: "bi-bank", title: "Banking", text: "Know your accounts and financial products." },
];

const FEATURED = [
  { color: "book-purple", tag: "Popular", icon: "bi-wallet2", title: ["Personal", "Finance"], name: "Personal Finance for Beginners", author: "Financial Learning Press", price: 500, id: "BOOK001" },
  { color: "book-blue", tag: "New", icon: "bi-graph-up-arrow", title: ["Smart", "Investment"], name: "Introduction to Investment", author: "Finance Academy", price: 650, id: "BOOK002" },
  { color: "book-green", icon: "bi-piggy-bank", title: ["The Art of", "Saving"], name: "The Art of Saving Money", author: "Money Matters", price: 450, id: "BOOK003" },
  { color: "book-orange", icon: "bi-shield-check", title: ["Understanding", "Insurance"], name: "Understanding Insurance", author: "Financial Knowledge Hub", price: 700, id: "BOOK004" },
];

const SERVICES = [
  { icon: "bi-qr-code-scan", title: "QR payment", text: "Pay quickly with QR-based payment services." },
  { icon: "bi-receipt", title: "Receipt management", text: "View and keep your payment receipts online." },
  { icon: "bi-truck", title: "Delivery information", text: "Track your order and see delivery details." },
  { icon: "bi-chat-left-text", title: "Grievances", text: "Report a problem and follow its progress.", link: true },
];

function useCountUp(target, duration = 1500) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    let frame;
    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      setValue(Math.round(target * progress));

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

function Stat({ target, label }) {
  const value = useCountUp(target);

  return (
    <div className="stat-item">
      <div className="stat-number">{value}+</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function Home() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (window.location.hash) {
      document.querySelector(window.location.hash)?.scrollIntoView({
        behavior: "smooth",
      });
    }
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? "/books?search=" + encodeURIComponent(q) : "/books");
  }

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>

      <HomeNavbar />

      {/* NEW FINLIT DASHBOARD STYLING */}
      <style>{`
        .finance-visual {
          position: relative;
          min-height: 570px;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: visible;
          isolation: isolate;
        }

        .finance-glow {
          position: absolute;
          width: 440px;
          height: 440px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(109,61,245,.17), rgba(109,61,245,.04) 65%, transparent 70%);
          z-index: -1;
        }

        .finance-dashboard {
          width: 100%;
          max-width: 390px;
          padding: 24px;
          border: 1px solid #eee9ff;
          border-radius: 26px;
          background: rgba(255,255,255,.96);
          box-shadow: 0 25px 70px rgba(65,40,130,.15);
          position: relative;
          z-index: 1;
          transform: rotate(-2deg);
          transition: transform .4s ease;
        }

        .finance-dashboard:hover {
          transform: rotate(0deg) translateY(-5px);
        }

        .finance-dashboard-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 22px;
        }

        .dashboard-label {
          font-size: 10px;
          letter-spacing: 1.5px;
          font-weight: 700;
          color: #8b7cae;
        }

        .finance-dashboard-header h3 {
          margin: 5px 0 0;
          font-size: 23px;
          font-weight: 750;
          color: #242039;
        }

        .dashboard-avatar {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          border-radius: 14px;
          background: #f0eaff;
          color: #6d3df5;
          font-size: 20px;
        }

        .balance-card {
          padding: 20px;
          border-radius: 19px;
          background: linear-gradient(135deg, #6d3df5, #5430c8);
          color: white;
        }

        .balance-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 13px;
        }

        .balance-top i {
          font-size: 20px;
        }

        .balance-card h2 {
          font-size: 30px;
          font-weight: 750;
          margin: 12px 0 20px;
          color: white;
        }

        .balance-progress {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 10px;
          white-space: nowrap;
        }

        .progress-track {
          height: 7px;
          flex: 1;
          background: rgba(255,255,255,.25);
          border-radius: 10px;
          overflow: hidden;
        }

        .progress-fill {
          width: 65%;
          height: 100%;
          background: white;
          border-radius: 10px;
        }

        .finance-summary {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
          margin: 18px 0;
        }

        .summary-card {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 13px 10px;
          border: 1px solid #f0edf7;
          border-radius: 15px;
          background: white;
        }

        .summary-icon {
          width: 34px;
          height: 34px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          font-size: 16px;
          flex-shrink: 0;
        }

        .summary-icon.income {
          background: #e6f8ef;
          color: #21a36c;
        }

        .summary-icon.expense {
          background: #fff0e8;
          color: #e68b45;
        }

        .summary-card small,
        .summary-card strong {
          display: block;
        }

        .summary-card small {
          color: #8a849d;
          font-size: 10px;
          margin-bottom: 5px;
        }

        .summary-card strong {
          color: #28233b;
          font-size: 12px;
          white-space: nowrap;
        }

        .finance-chart-card {
          padding: 18px;
          border: 1px solid #f0edf7;
          border-radius: 18px;
        }

        .chart-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .chart-heading strong,
        .chart-heading small {
          display: block;
        }

        .chart-heading strong {
          font-size: 14px;
          color: #29243d;
        }

        .chart-heading small {
          font-size: 10px;
          color: #9992aa;
          margin-top: 5px;
        }

        .chart-badge {
          background: #e8f8ef;
          color: #239c65;
          padding: 6px 9px;
          border-radius: 8px;
          font-size: 11px;
          font-weight: 700;
        }

        .finance-chart {
          height: 105px;
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 10px;
          padding-top: 15px;
        }

        .chart-column {
          height: 100%;
          flex: 1;
          display: flex;
          align-items: flex-end;
        }

        .chart-bar {
          width: 100%;
          min-height: 10px;
          background: #d9ccff;
          border-radius: 6px 6px 2px 2px;
        }

        .chart-bar.active {
          background: #6d3df5;
        }

        .chart-months {
          display: flex;
          justify-content: space-between;
          margin-top: 10px;
          color: #aaa3b8;
          font-size: 9px;
        }

        .finance-activity {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 16px;
          padding: 13px;
          border-radius: 15px;
          background: #faf9ff;
        }

        .activity-icon {
          width: 38px;
          height: 38px;
          display: grid;
          place-items: center;
          border-radius: 12px;
          background: #eee7ff;
          color: #6d3df5;
          font-size: 18px;
        }

        .finance-activity strong,
        .finance-activity small {
          display: block;
        }

        .finance-activity strong {
          font-size: 12px;
          color: #302a44;
        }

        .finance-activity small {
          margin-top: 4px;
          font-size: 10px;
          color: #8f879f;
        }

        .activity-check {
          margin-left: auto;
          color: #28ad78;
        }

        .finance-floating-card {
          position: absolute;
          z-index: 2;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 15px 18px;
          background: white;
          border: 1px solid #f0edf7;
          border-radius: 17px;
          box-shadow: 0 15px 40px rgba(60,40,120,.12);
          animation: financeFloat 4s ease-in-out infinite;
        }

        .finance-floating-card small,
        .finance-floating-card strong {
          display: block;
        }

        .finance-floating-card small {
          font-size: 11px;
          color: #8b849d;
          margin-bottom: 5px;
        }

        .finance-floating-card strong {
          font-size: 13px;
          color: #28223b;
          white-space: nowrap;
        }

        .savings-floating {
          top: 95px;
          left: -15px;
        }

        .learning-floating {
          bottom: 75px;
          right: -15px;
          animation-delay: 1.5s;
        }

        .finance-visual .floating-icon {
          width: 42px;
          height: 42px;
          display: grid;
          place-items: center;
          background: #eee7ff;
          color: #6d3df5;
          border-radius: 13px;
          font-size: 20px;
          flex-shrink: 0;
        }

        .finance-visual .floating-icon.green {
          background: #e4f8ee;
          color: #21a36c;
        }

        @keyframes financeFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }

        @media (max-width: 991px) {
          .finance-visual {
            min-height: 530px;
            margin-top: 20px;
          }

          .finance-dashboard {
            max-width: 370px;
          }

          .savings-floating {
            left: 0;
          }

          .learning-floating {
            right: 0;
          }
        }

        @media (max-width: 576px) {
          .finance-visual {
            min-height: 470px;
            padding: 15px 0;
          }

          .finance-dashboard {
            max-width: 330px;
            padding: 17px;
            border-radius: 22px;
          }

          .finance-dashboard-header h3 {
            font-size: 20px;
          }

          .balance-card {
            padding: 16px;
          }

          .balance-card h2 {
            font-size: 25px;
          }

          .finance-summary {
            gap: 8px;
          }

          .summary-card {
            gap: 7px;
            padding: 10px 7px;
          }

          .summary-card strong {
            font-size: 10px;
          }

          .finance-chart-card {
            padding: 14px;
          }

          .finance-floating-card {
            padding: 10px 12px;
            gap: 8px;
          }

          .finance-floating-card strong {
            font-size: 10px;
          }

          .finance-floating-card small {
            font-size: 9px;
          }

          .finance-visual .floating-icon {
            width: 34px;
            height: 34px;
            font-size: 16px;
          }

          .savings-floating {
            top: 30px;
            left: -5px;
          }

          .learning-floating {
            bottom: 30px;
            right: -5px;
          }
        }


        
/* =================================
   FINLIT HERO HEADING
================================= */

.hero-section .hero-title {
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(2.5rem, 4.2vw, 4rem);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -1.5px;
  color: #211b36;
  margin-bottom: 24px;

  animation: heroTitleReveal 1s
    cubic-bezier(0.22, 1, 0.36, 1) both;
}

/* Highlighted knowledge text */
.hero-section .hero-title-accent {
  font-family: Georgia, "Times New Roman", serif;
  font-style: italic;
  font-weight: 500;
  letter-spacing: -1.5px;

  background: linear-gradient(
    120deg,
    #6d3df5,
    #9469f8,
    #5b30d0
  );

  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;

  display: inline-block;
  position: relative;
}

/* Animated underline */
.hero-section .hero-title-accent::after {
  content: "";
  position: absolute;

  left: 3%;
  bottom: -5px;

  width: 94%;
  height: 3px;

  border-radius: 50%;

  background: linear-gradient(
    90deg,
    transparent,
    #a78bfa,
    #6d3df5,
    #a78bfa,
    transparent
  );

  transform: scaleX(0);
  transform-origin: left;

  animation: knowledgeUnderline 2.5s ease-in-out infinite;
}

/* Heading entrance */
@keyframes heroTitleReveal {
  from {
    opacity: 0;
    transform: translateY(18px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Underline continuously comes and goes */
@keyframes knowledgeUnderline {
  0% {
    transform: scaleX(0);
    opacity: 0;
  }

  15% {
    transform: scaleX(1);
    opacity: 1;
  }

  65% {
    transform: scaleX(1);
    opacity: 1;
  }

  85% {
    transform: scaleX(0);
    opacity: 0;
  }

  100% {
    transform: scaleX(0);
    opacity: 0;
  }
}

/* Mobile responsive heading */
@media (max-width: 576px) {
  .hero-section .hero-title {
    font-size: clamp(2.2rem, 8.5vw, 3.2rem);
    letter-spacing: -1px;
    line-height: 1.15;
  }

  .hero-section .hero-title-accent {
    letter-spacing: -1px;
  }
}

/* Accessibility */
@media (prefers-reduced-motion: reduce) {
  .hero-section .hero-title {
    animation: none;
  }

  .hero-section .hero-title-accent::after {
    animation: none;
    transform: scaleX(1);
    opacity: 1;
  }
}

/* =================================
   FLOATING GRIEVANCE SUPPORT
================================= */

.floating-grievance {
  position: fixed;
  right: 0;
  top: 45%;
  transform: translateY(-50%);
  z-index: 1000;
  width: 185px;
  padding: 17px 15px;
  background: #ffffff;
  border: 1px solid #eee8ff;
  border-right: none;
  border-radius: 16px 0 0 16px;
  box-shadow: 0 8px 30px rgba(65, 40, 130, 0.14);
  text-decoration: none;
  transition: width 0.3s ease, box-shadow 0.3s ease;
}

.floating-grievance:hover {
  width: 200px;
  box-shadow: 0 12px 35px rgba(65, 40, 130, 0.22);
}

.floating-grievance-icon {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: #eee8ff;
  color: #6d3df5;
  font-size: 21px;
  margin-bottom: 11px;
}

.floating-grievance strong {
  display: block;
  color: #29233e;
  font-size: 14px;
  margin-bottom: 5px;
}

.floating-grievance p {
  color: #89829b;
  font-size: 11px;
  line-height: 1.5;
  margin: 0 0 12px;
}

.floating-grievance span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #6d3df5;
  font-size: 11px;
  font-weight: 700;
}

.floating-grievance span i {
  transition: transform 0.3s ease;
}

.floating-grievance:hover span i {
  transform: translateX(4px);
}

/* Mobile screen */
@media (max-width: 576px) {
  .floating-grievance {
    top: auto;
    bottom: 85px;
    right: 12px;
    transform: none;
    width: auto;
    padding: 12px 15px;
    border: 1px solid #eee8ff;
    border-radius: 15px;
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .floating-grievance:hover {
    width: auto;
  }

  .floating-grievance-icon {
    margin: 0;
    width: 38px;
    height: 38px;
    flex-shrink: 0;
  }

  .floating-grievance p {
    display: none;
  }

  .floating-grievance strong {
    margin: 0;
    font-size: 12px;
  }

  .floating-grievance span {
    font-size: 10px;
  }
}

      `}</style>

      <main id="main">

        {/* HERO SECTION */}
        <section className="hero-section">
          <div className="container">
            <div className="row align-items-center g-5">

              <div className="col-lg-7">
                <p className="hero-tagline">
                  Learn today. Secure tomorrow.
                </p>

                <h1 className="hero-title">
                  Build your<br />
                  financial future<br />
                  through{" "}
                  <span className="hero-title-accent">knowledge</span>
                </h1>

                <p className="hero-description">
                  Find books on saving, investing, banking and insurance,
                  and order them online with QR payment.
                </p>

                <form className="search-form" role="search" onSubmit={handleSearch}>
                  <div className="search-input">
                    <i className="bi bi-search"></i>

                    <label htmlFor="searchInput" className="visually-hidden">
                      Search books
                    </label>

                    <input
                      type="text"
                      id="searchInput"
                      placeholder="Search by title, author or topic"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>

                  <button type="submit">Search books</button>
                </form>

                <div className="quick-topics">
                  <span>Popular:</span>

                  {TOPICS.map((t) => (
                    <Link
                      key={t}
                      to={"/books?search=" + encodeURIComponent(t)}
                    >
                      {t}
                    </Link>
                  ))}
                </div>

                <div className="hero-stats">
                  {STATS.map((s) => (
                    <Stat key={s.label} {...s} />
                  ))}
                </div>
              </div>

              {/* NEW FINANCIAL DASHBOARD */}
              <div className="col-lg-5">
                <div className="hero-visual finance-visual" aria-hidden="true">

                  <div className="finance-glow"></div>

                  <div className="finance-dashboard">

                    <div className="finance-dashboard-header">
                      <div>
                        <span className="dashboard-label">
                          FINLIT MONEY PLAN
                        </span>
                        <h3>My finances</h3>
                      </div>

                      <div className="dashboard-avatar">
                        <i className="bi bi-person"></i>
                      </div>
                    </div>

                    <div className="balance-card">
                      <div className="balance-top">
                        <span>Total savings</span>
                        <i className="bi bi-wallet2"></i>
                      </div>

                      <h2>Rs. 24,500</h2>

                      <div className="balance-progress">
                        <div className="progress-track">
                          <div className="progress-fill"></div>
                        </div>
                        <span>65% of goal</span>
                      </div>
                    </div>

                    <div className="finance-summary">

                      <div className="summary-card">
                        <div className="summary-icon income">
                          <i className="bi bi-arrow-down-left"></i>
                        </div>

                        <div>
                          <small>Monthly income</small>
                          <strong>Rs. 35,000</strong>
                        </div>
                      </div>

                      <div className="summary-card">
                        <div className="summary-icon expense">
                          <i className="bi bi-arrow-up-right"></i>
                        </div>

                        <div>
                          <small>Expenses</small>
                          <strong>Rs. 18,200</strong>
                        </div>
                      </div>

                    </div>

                    <div className="finance-chart-card">

                      <div className="chart-heading">
                        <div>
                          <strong>Saving habits</strong>
                          <small>Monthly overview</small>
                        </div>

                        <span className="chart-badge">+18%</span>
                      </div>

                      <div className="finance-chart">
                        {[35, 55, 42, 75, 60, 90, 70].map((height, index) => (
                          <div className="chart-column" key={index}>
                            <div
                              className={"chart-bar " + (index === 5 ? "active" : "")}
                              style={{ height: height + "%" }}
                            ></div>
                          </div>
                        ))}
                      </div>

                      <div className="chart-months">
                        <span>Jan</span>
                        <span>Feb</span>
                        <span>Mar</span>
                        <span>Apr</span>
                        <span>May</span>
                        <span>Jun</span>
                        <span>Jul</span>
                      </div>

                    </div>

                    <div className="finance-activity">
                      <div className="activity-icon">
                        <i className="bi bi-book"></i>
                      </div>

                      <div>
                        <strong>Financial learning</strong>
                        <small>Building better money habits</small>
                      </div>

                      <i className="bi bi-check-circle-fill activity-check"></i>
                    </div>

                  </div>

                  <div className="finance-floating-card savings-floating">
                    <div className="floating-icon">
                      <i className="bi bi-piggy-bank"></i>
                    </div>

                    <div>
                      <small>Saving goal</small>
                      <strong>Save every month</strong>
                    </div>
                  </div>

                  <div className="finance-floating-card learning-floating">
                    <div className="floating-icon green">
                      <i className="bi bi-lightbulb"></i>
                    </div>

                    <div>
                      <small>Financial knowledge</small>
                      <strong>Learn. Plan. Grow.</strong>
                    </div>
                  </div>

                </div>
              </div>

            </div>
          </div>
        </section>

        {/* CATEGORIES */}
        <section className="categories-section">
          <div className="container">

            <div className="section-heading">
              <span>Explore topics</span>
              <h2>Start with what you need to learn</h2>
              <p>Pick a topic to see books that cover it.</p>
            </div>

            <div className="row g-4">
              {CATEGORIES.map((c) => (
                <div className="col-6 col-lg-3" key={c.title}>
                  <Link
                    to={"/books?search=" + encodeURIComponent(c.title)}
                    className="category-card"
                  >
                    <div className="category-icon">
                      <i className={"bi " + c.icon}></i>
                    </div>

                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </Link>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* FEATURED BOOKS */}
        <section className="books-section">
          <div className="container">

            <div className="books-heading">
              <div>
                <span className="eyebrow">Our collection</span>
                <h2>Featured books</h2>
              </div>

              <Link to="/books" className="view-all-btn">
                View all books <i className="bi bi-arrow-right"></i>
              </Link>
            </div>

            <div className="row g-4">
              {FEATURED.map((b) => (
                <div className="col-6 col-lg-3" key={b.id}>
                  <Link to={"/books/" + b.id} className="book-card">

                    <div className={"book-image " + b.color}>
                      {b.tag && <span className="book-tag">{b.tag}</span>}

                      <i className={"bi " + b.icon}></i>

                      <h3>
                        {b.title[0]}<br />
                        {b.title[1]}
                      </h3>
                    </div>

                    <div className="book-content">
                      <h4>{b.name}</h4>
                      <p className="author">By {b.author}</p>

                      <div className="book-bottom">
                        <strong>Rs. {b.price}</strong>
                        <span className="go">
                          <i className="bi bi-arrow-up-right"></i>
                        </span>
                      </div>
                    </div>

                  </Link>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* SERVICES */}
        <section className="services-section" id="services">
          <div className="container">

            <div className="section-heading">
              <span>Our services</span>
              <h2>From finding a book to receiving it</h2>
              <p>Everything happens on one platform.</p>
            </div>

            <div className="row g-4">
              {SERVICES.map((s, i) => (
                <div className="col-md-6 col-lg-3" key={s.title}>
                  <div className="service-card">

                    <div className="step-no">{i + 1}</div>

                    <i className={"bi " + s.icon}></i>

                    <h3>{s.title}</h3>
                    <p>{s.text}</p>

                    {s.link && (
                      <Link to="/grievances" className="card-link">
                        Submit a grievance
                      </Link>
                    )}

                  </div>
                </div>
              ))}
            </div>

          </div>
        </section>

        {/* ABOUT */}
        <section className="about-section" id="about">
          <div className="container">
            <div className="row align-items-center g-5">

              <div className="col-lg-6">
                <span className="eyebrow">About FinLit</span>

                <h2>
                  Making financial knowledge{" "}
                  <span>accessible to everyone</span>
                </h2>

                <p>
                  FinLit is an online financial literacy bookstore that makes
                  useful financial knowledge easier to find.
                </p>

                <p>
                  We bring together learning resources and books on saving,
                  budgeting, investment, banking, insurance and personal finance.
                </p>

                <Link to="/learn" className="primary-btn">
                  Explore financial learning
                  <i className="bi bi-arrow-right"></i>
                </Link>
              </div>

              <div className="col-lg-6">
                <div className="about-visual">

                  <div className="about-icon">
                    <i className="bi bi-lightbulb"></i>
                  </div>

                  <h3>
                    Knowledge is the first step toward financial confidence.
                  </h3>

                  <div className="about-points">
                    <div>
                      <i className="bi bi-check-circle-fill"></i>
                      Easy access to financial information
                    </div>

                    <div>
                      <i className="bi bi-check-circle-fill"></i>
                      Search and discover useful books
                    </div>

                    <div>
                      <i className="bi bi-check-circle-fill"></i>
                      Convenient online services
                    </div>
                  </div>

                </div>
              </div>

            </div>
          </div>
        </section>

{/* FLOATING GRIEVANCE SUPPORT */}
<Link to="/grievances" className="floating-grievance">
  <div className="floating-grievance-icon">
    <i className="bi bi-headset"></i>
  </div>

  <strong>Need Help?</strong>

  <p>
    Facing a problem with your order, payment or delivery?
    We are here to help.
  </p>

  <span>
    Submit a Grievance
    <i className="bi bi-arrow-right"></i>
  </span>
</Link>


      </main>

      <HomeFooter />
    </>
  );
}
