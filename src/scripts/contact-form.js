// Contact form → POST /api/contact
// Protection layers: two honeypots + time-trap + per-IP rate limiting
// (verified server-side), delivery via Resend. The backend lives in
// src/pages/api/contact.ts.

function initContactForm() {
	const form = document.getElementById("contact-form");
	if (!form) return;

	const successPanel = document.getElementById("form-success");
	const errorPanel = document.getElementById("form-error");
	const tsField = document.getElementById("form-ts");
	const submitButton = form.querySelector("button[type='submit']");

	// Time-trap: stamp when the form rendered, so the server can reject
	// submissions that arrive suspiciously fast (bots).
	if (tsField) tsField.value = String(Date.now());

	const fields = {
		name: form.querySelector("#name"),
		message: form.querySelector("#message"),
		email: form.querySelector("#email"),
	};
	const errors = {
		name: form.querySelector("[data-error-for='name']"),
		message: form.querySelector("[data-error-for='message']"),
		email: form.querySelector("[data-error-for='email']"),
	};

	const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

	function setError(key, message) {
		const el = errors[key];
		const field = fields[key].closest(".field");
		if (!el || !field) return;
		if (message) {
			el.textContent = message;
			el.classList.remove("hidden");
			field.classList.add("field--error");
		} else {
			el.textContent = "";
			el.classList.add("hidden");
			field.classList.remove("field--error");
		}
	}

	function validate() {
		const found = {};
		if (!fields.name.value.trim()) found.name = "Please enter your name.";
		const email = fields.email.value.trim();
		if (!email) found.email = "Please enter your email address.";
		else if (!EMAIL_RE.test(email)) found.email = "Please enter a valid email address.";
		if (!fields.message.value.trim()) found.message = "Please enter a message.";
		return found;
	}

	function showPanel(panel) {
		for (const p of [successPanel, errorPanel]) {
			if (!p) continue;
			if (p === panel) p.classList.remove("hidden");
			else p.classList.add("hidden");
		}
	}

	// Clear a field's error as soon as the visitor edits it
	Object.keys(fields).forEach((key) => {
		fields[key].addEventListener("input", () => setError(key, ""));
	});

	form.addEventListener("submit", async (e) => {
		e.preventDefault();
		if (successPanel) successPanel.classList.add("hidden");
		if (errorPanel) errorPanel.classList.add("hidden");

		const found = validate();
		Object.keys(errors).forEach((key) => setError(key, found[key] || ""));
		if (Object.keys(found).length > 0) return;

		const payload = {
			name: fields.name.value,
			email: fields.email.value,
			message: fields.message.value,
			_honeypot: form.querySelector("[name='_honeypot']").value,
			_website: form.querySelector("[name='_website']").value,
			_ts: tsField ? tsField.value : "0",
		};

		const originalLabel = submitButton ? submitButton.textContent : "";
		if (submitButton) {
			submitButton.disabled = true;
			submitButton.textContent = "Sending…";
		}

		try {
			const res = await fetch("/api/contact", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = await res.json().catch(() => ({}));

			if (res.ok && data.ok) {
				form.reset();
				if (tsField) tsField.value = String(Date.now()); // fresh time-trap for the next submit
				showPanel(successPanel);
			} else {
				showPanel(errorPanel);
			}
		} catch {
			showPanel(errorPanel);
		} finally {
			if (submitButton) {
				submitButton.disabled = false;
				submitButton.textContent = originalLabel;
			}
		}
	});
}

initContactForm();
