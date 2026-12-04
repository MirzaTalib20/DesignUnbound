// Contact page: copy-to-clipboard, enquiry form (posts to /api/enquiries, falls back to email) and scroll animations
(() => {
  /**
   * Enquiry Endpoint Configuration:
   * Points to your backend API (or included server-contact.js at /api/enquiries).
   * Never exposes SMTP credentials or secrets in client-side code.
   */
  const CONTACT_CONFIG = window.DU_CONTACT_CONFIG || {
    endpoint: '/api/enquiries',
    studioEmail: 'designunbound.in@gmail.com'
  };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =====================================================================
     COPY-TO-CLIPBOARD INTERACTION
     ===================================================================== */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const originalText = btn.textContent;
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        // Fallback for older or file:// contexts
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      btn.textContent = 'Copied ✓';
      btn.classList.add('is-copied');
      setTimeout(() => {
        btn.textContent = originalText;
        btn.classList.remove('is-copied');
      }, 2200);
    });
  });

  /* =====================================================================
     ENQUIRY FORM: FLOATING LABELS, VALIDATION & REAL SUBMISSION FLOW
     ===================================================================== */
  const form = document.getElementById('duEnquiryForm');
  const loadedAtInput = document.getElementById('fFormLoadedAt');
  const submitBtn = document.getElementById('duSubmitBtn');
  const submitText = document.getElementById('duSubmitText');
  const successBox = document.getElementById('duFormSuccess');
  const errorBox = document.getElementById('duFormError');
  const errorMsgEl = document.getElementById('duFormErrorMsg');
  const mailtoFallback = document.getElementById('duMailtoFallback');

  const fields = {
    fullName: document.getElementById('fFullName'),
    email: document.getElementById('fEmail'),
    phone: document.getElementById('fPhone'),
    enquiryType: document.getElementById('fEnquiryType'),
    projectLocation: document.getElementById('fLocation'),
    message: document.getElementById('fMessage')
  };

  // Timestamp for server-side bot timing check
  loadedAtInput.value = String(Date.now());

  // Pre-select Enquiry Type if linked via URL query e.g. contact.html?type=Collaboration
  const urlType = new URLSearchParams(window.location.search).get('type');
  if (urlType) {
    const match = Array.from(fields.enquiryType.options).find(
      (o) => o.value.toLowerCase() === urlType.toLowerCase()
    );
    if (match) fields.enquiryType.value = match.value;
  }

  // Floating label filled-state sync
  Object.values(fields).forEach((input) => {
    const wrapper = input.closest('.du-field');
    const syncFilled = () => {
      wrapper.classList.toggle('is-filled', input.value.trim().length > 0);
    };
    input.addEventListener('input', () => {
      syncFilled();
      if (wrapper.classList.contains('has-error')) validateSingleField(input.name);
    });
    input.addEventListener('change', () => {
      syncFilled();
      if (wrapper.classList.contains('has-error')) validateSingleField(input.name);
    });
    input.addEventListener('blur', () => {
      syncFilled();
      if (input.value.trim().length > 0) validateSingleField(input.name);
    });
    syncFilled();
  });

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setFieldError(key, msg) {
    const input = fields[key];
    const wrapper = input.closest('.du-field');
    const errEl = wrapper.querySelector('.du-field-error');
    wrapper.classList.toggle('has-error', Boolean(msg));
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    errEl.textContent = msg || '';
    return !msg;
  }

  function validateSingleField(key) {
    const val = fields[key].value.trim();
    if (key === 'fullName') {
      if (!val) return setFieldError(key, 'Please enter your full name.');
      if (val.length < 2) return setFieldError(key, 'Name must be at least 2 characters.');
      return setFieldError(key, '');
    }
    if (key === 'email') {
      if (!val) return setFieldError(key, 'Please enter your email address.');
      if (!EMAIL_RE.test(val)) return setFieldError(key, 'Please enter a valid email address.');
      return setFieldError(key, '');
    }
    if (key === 'phone') {
      if (!val) return setFieldError(key, 'Please enter your phone number.');
      const digits = val.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return setFieldError(key, 'Please enter a valid phone number (10–15 digits).');
      }
      return setFieldError(key, '');
    }
    if (key === 'enquiryType') {
      if (!val) return setFieldError(key, 'Please select an enquiry type.');
      return setFieldError(key, '');
    }
    if (key === 'message') {
      if (!val) return setFieldError(key, 'Please tell us briefly about your project or enquiry.');
      if (val.length < 10) return setFieldError(key, 'Please provide at least a short sentence (10+ characters).');
      return setFieldError(key, '');
    }
    return setFieldError(key, '');
  }

  function buildMailtoHref(payload) {
    const subject = encodeURIComponent(`[Design Unbound Enquiry] ${payload.enquiryType} — ${payload.fullName}`);
    const lines = [
      `Name: ${payload.fullName}`,
      `Email: ${payload.email}`,
      `Phone: ${payload.phone}`,
      `Enquiry Type: ${payload.enquiryType}`,
      payload.projectLocation ? `Project Location: ${payload.projectLocation}` : '',
      '',
      payload.message
    ].filter((l, i, arr) => l !== '' || (i > 0 && arr[i - 1] !== ''));
    return `mailto:${CONTACT_CONFIG.studioEmail}?subject=${subject}&body=${encodeURIComponent(lines.join('\n'))}`;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    successBox.classList.remove('is-visible');
    errorBox.classList.remove('is-visible');

    const requiredKeys = ['fullName', 'email', 'phone', 'enquiryType', 'message'];
    let firstInvalid = null;
    let allValid = true;

    requiredKeys.forEach((key) => {
      const ok = validateSingleField(key);
      if (!ok) {
        allValid = false;
        if (!firstInvalid) firstInvalid = fields[key];
      }
    });

    if (!allValid) {
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const payload = {
      fullName: fields.fullName.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.trim(),
      enquiryType: fields.enquiryType.value.trim(),
      projectLocation: fields.projectLocation.value.trim(),
      message: fields.message.value.trim(),
      company_website: document.getElementById('fCompanyWebsite').value,
      formLoadedAt: Number(loadedAtInput.value) || 0
    };

    mailtoFallback.href = buildMailtoHref(payload);

    submitBtn.classList.add('is-loading');
    submitBtn.disabled = true;
    submitText.textContent = 'Sending…';

    try {
      if (window.location.protocol === 'file:') {
        throw new Error('Enquiry backend is not connected in local file preview. Run server-contact.js or send directly via email below.');
      }

      const res = await fetch(CONTACT_CONFIG.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        // Surface server-side field validation errors if returned
        if (data.fieldErrors && typeof data.fieldErrors === 'object') {
          Object.entries(data.fieldErrors).forEach(([k, msg]) => {
            if (fields[k]) setFieldError(k, msg);
          });
        }
        throw new Error(data.error || 'Could not submit your enquiry right now. Please try again or email our studio directly.');
      }

      // Genuine server-confirmed submission
      form.reset();
      loadedAtInput.value = String(Date.now());
      Object.values(fields).forEach((inp) => inp.closest('.du-field').classList.remove('is-filled'));
      successBox.classList.add('is-visible');
      successBox.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'nearest' });
    } catch (err) {
      errorMsgEl.textContent = err.message || 'Unable to submit enquiry right now. Please reach us directly via email or phone below.';
      errorBox.classList.add('is-visible');
    } finally {
      submitBtn.classList.remove('is-loading');
      submitBtn.disabled = false;
      submitText.textContent = 'Send Enquiry';
    }
  });

  // Closing CTA scrolls smoothly to enquiry form and focuses Full Name
  document.getElementById('duStartConversationBtn').addEventListener('click', (e) => {
    e.preventDefault();
    document.getElementById('enquiry-form').scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'start'
    });
    setTimeout(() => fields.fullName.focus({ preventScroll: true }), 550);
  });

  /* =====================================================================
     GSAP 3 + SCROLLTRIGGER + SPLITTEXT ANIMATIONS
     ===================================================================== */
  if (prefersReducedMotion || !window.gsap || !window.ScrollTrigger) return;

  const { gsap, ScrollTrigger, SplitText } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);

  function initAnimations() {
    const cleanups = [];

    // 1. Hero Character-by-Character Reveal + Image Clip-Path + SVG Line Draw
    const displaySplit = SplitText.create('#heroDisplay', { type: 'chars', mask: 'chars' });
    const subSplit = SplitText.create('#heroSub', { type: 'lines', mask: 'lines' });

    const svgLines = Array.from(document.querySelectorAll('.du-svg-line'));
    svgLines.forEach((line) => {
      const len = typeof line.getTotalLength === 'function' ? Math.ceil(line.getTotalLength()) : 1440;
      line.style.strokeDasharray = `${len}`;
      line.style.strokeDashoffset = `${len}`;
    });

    const heroTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    heroTl
      .to(svgLines, { strokeDashoffset: 0, stagger: 0.12, duration: 1.1, ease: 'power2.inOut' }, 0)
      .from('#contactHeading', { opacity: 0, x: -16, duration: 0.5 }, 0.05)
      .from(displaySplit.chars, { yPercent: 112, opacity: 0, stagger: 0.035, duration: 0.8 }, 0.1)
      .from('#heroRule', { scaleX: 0, duration: 0.55 }, 0.35)
      .from(subSplit.lines, { yPercent: 108, opacity: 0, stagger: 0.08, duration: 0.7 }, 0.4)
      .fromTo(
        '#heroMask',
        { clipPath: 'inset(100% 0% 0% 0%)' },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.0, ease: 'power3.inOut' },
        0.2
      )
      .from('#heroGeoBlue', { scaleX: 0, opacity: 0, duration: 0.75 }, 0.42)
      .from('#heroGeoCoral', { scaleX: 0, duration: 0.65 }, 0.52);

    const heroParallax = gsap.fromTo(
      '#heroImg',
      { yPercent: -6 },
      {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: '#heroMask', start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      }
    );

    cleanups.push(() => {
      heroTl.kill();
      heroParallax.kill();
      displaySplit.revert();
      subSplit.revert();
    });

    // 2. Contact Information Staggered Reveal + Animated Vertical Connecting Line
    const infoItems = Array.from(document.querySelectorAll('[data-info-reveal]'));
    const infoTl = gsap.timeline({
      scrollTrigger: { trigger: '#contact-details', start: 'top 78%', once: true }
    });

    infoTl
      .from(infoItems, { y: 24, opacity: 0, stagger: 0.12, duration: 0.65, ease: 'power3.out' }, 0)
      .to('#duChannelsSpine', { scaleY: 1, duration: 0.9, ease: 'power2.inOut' }, 0.18)
      .from('#enquiry-form', { y: 30, opacity: 0, duration: 0.75, ease: 'power3.out' }, 0.15);

    cleanups.push(() => infoTl.kill());

    // 3. Map Location Panel Entrance
    const mapPanelAnim = gsap.from('#duMapPanel', {
      y: 28,
      opacity: 0,
      duration: 0.75,
      ease: 'power3.out',
      scrollTrigger: { trigger: '#find-studio', start: 'top 76%', once: true }
    });
    cleanups.push(() => mapPanelAnim.kill());

    // 4. Closing CTA Clip-Path Reveal + Subtle Background Parallax
    const ctaReveal = gsap.fromTo(
      '#duClosingBanner',
      { clipPath: 'inset(0% 0% 18% 0%)' },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        duration: 0.95,
        ease: 'power3.out',
        scrollTrigger: { trigger: '#duClosingBanner', start: 'top 84%', once: true }
      }
    );

    const ctaParallax = gsap.fromTo(
      '#duClosingImg',
      { yPercent: -6 },
      {
        yPercent: 6,
        ease: 'none',
        scrollTrigger: { trigger: '#duClosingBanner', start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      }
    );

    cleanups.push(() => {
      ctaReveal.kill();
      ctaParallax.kill();
    });

    window.addEventListener('pagehide', () => cleanups.forEach((fn) => fn()));
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      initAnimations();
      ScrollTrigger.refresh();
    });
  } else {
    initAnimations();
  }
})();
