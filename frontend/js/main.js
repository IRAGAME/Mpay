// Nav scroll effect
const navbar = document.getElementById('navbar');
if (navbar) {
  window.addEventListener('scroll', () => {
    if (window.scrollY > 20) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }
  });
}

// Animate elements on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.feature-card, .step').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(20px)';
  el.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
  observer.observe(el);
});

// Card hover interaction
const frontCard = document.querySelector('.vcard-front');
const backCard = document.querySelector('.vcard-back');
if (frontCard && backCard) {
  frontCard.addEventListener('mouseenter', () => {
    backCard.style.transform = 'rotate(9deg) translateX(8px)';
  });
  frontCard.addEventListener('mouseleave', () => {
    backCard.style.transform = 'rotate(6deg)';
  });
}
