document.addEventListener("DOMContentLoaded", () => {
  // 1. Mobile Navigation Toggle
  const menuToggle = document.querySelector(".menu-toggle");
  const navLinks = document.querySelector(".nav-links");

  if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navLinks.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
  }

  // 2. Dynamic Footer Year
  const yearSpan = document.getElementById("currentYear");
  if (yearSpan) {
    yearSpan.textContent = new Date().getFullYear();
  }

  // 3. Scroll-to-Top Button
  const scrollTopBtn = document.getElementById("scrollTopBtn");
  if (scrollTopBtn) {
    window.addEventListener("scroll", () => {
      if (window.scrollY > 220) {
        scrollTopBtn.classList.add("visible");
      } else {
        scrollTopBtn.classList.remove("visible");
      }
    });

    scrollTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // 4. Project Category Filtering (projects.html)
  const filterButtons = document.querySelectorAll(".filter-btn");
  const projectCards = document.querySelectorAll(".project-card");

  if (filterButtons.length && projectCards.length) {
    filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        filterButtons.forEach((btn) => btn.classList.remove("active"));
        button.classList.add("active");

        const selectedCategory = button.dataset.filter;
        projectCards.forEach((card) => {
          const matches =
            selectedCategory === "all" || card.dataset.category === selectedCategory;
          card.classList.toggle("is-hidden", !matches);
        });
      });
    });
  }

  // 5. Contact Form Validation & Backend API Submission (contact.html)
  const contactForm = document.getElementById("contactForm");
  const messageInput = document.getElementById("message");
  const charCount = document.getElementById("charCount");
  const feedback = document.getElementById("formFeedback");

  if (messageInput && charCount) {
    messageInput.addEventListener("input", () => {
      charCount.textContent = `${messageInput.value.length} / 500`;
    });
  }

  if (contactForm && feedback) {
    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();

      const name = contactForm.name.value.trim();
      const email = contactForm.email.value.trim();
      const message = contactForm.message.value.trim();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!name || !email || !message) {
        feedback.textContent = "Please fill in your name, email, and message.";
        feedback.className = "form-feedback error";
        return;
      }

      if (!emailPattern.test(email)) {
        feedback.textContent = "Please enter a valid email address.";
        feedback.className = "form-feedback error";
        return;
      }

      const submitBtn = contactForm.querySelector('button[type="submit"]');
      const apiUrl = contactForm.dataset.apiUrl || "http://localhost:5000/api/contact";

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }
      feedback.textContent = "Sending your message...";
      feedback.className = "form-feedback";

      try {
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, message }),
        });

        let data;
        try {
          data = await response.json();
        } catch (err) {
          data = null;
        }

        if (!response.ok || !data.success) {
          feedback.textContent = data.error || "Could not send message. Please try again.";
          feedback.className = "form-feedback error";
        } else {
          feedback.textContent = data.message || "Message sent successfully!";
          feedback.className = "form-feedback success";
          contactForm.reset();
          if (charCount) {
            charCount.textContent = "0 / 500";
          }
        }
      } catch (err) {
        feedback.textContent = "Cannot reach backend server. Make sure server.js is running on port 5000.";
        feedback.className = "form-feedback error";
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Send Message";
        }
      }
    });
  }
});