(() => {
  window.turnstile = {
    render(element) {
      element.textContent =
        "כניסה דרך בורר הזהויות / Use the demo identity selector";
      return "demo";
    },
    remove() {},
  };
  const roleKey = "jawl-demo-person";
  const sessionKey = "sb-127-auth-token";
  const selected = localStorage.getItem(roleKey) || "";
  const person = window.demoPeople.find((p) => p.id === selected);
  if (person) {
    localStorage.setItem(
      sessionKey,
      JSON.stringify({
        access_token: person.token,
        refresh_token: "demo",
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: {
          id: person.id,
          email: person.profile.username + "@users.jawl.invalid",
          factors: [],
        },
      }),
    );
  } else {
    localStorage.removeItem(sessionKey);
  }

  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("aside");
    bar.style.cssText =
      "padding:0.7rem 1rem;background:#193f34;color:white;display:flex;gap:0.7rem;align-items:center;flex-wrap:wrap";
    const title = document.createElement("strong");
    title.textContent = "הדמיה מקומית · Local simulation";
    const label = document.createElement("label");
    label.textContent = "זהות בהדמיה / Demo identity ";
    const picker = document.createElement("select");
    picker.style.cssText =
      "color-scheme:light;background:#fff;color:#172d24;max-inline-size:100%";
    picker.add(new Option("אורח / Guest", ""));
    for (const p of window.demoPeople) {
      const role =
        p.role === "founder" ? "מייסדת / Founder (mock MFA)" : "חבר/ה / Member";
      picker.add(new Option(p.he + " / " + p.en + " · " + role, p.id));
    }
    for (const option of picker.options)
      option.style.cssText = "color:#172d24;background:#fff";
    picker.value = person?.id ?? "";
    picker.onchange = () => {
      localStorage.setItem(roleKey, picker.value);
      location.reload();
    };
    label.append(picker);
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "איפוס הדגמה / Reset demo";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    status.textContent = "Spiral + Studio / ספירלה וסטודיו";
    reset.onclick = async () => {
      if (!confirm("לאפס נתוני הדגמה? / Reset synthetic demo data?")) return;
      reset.disabled = true;
      try {
        const result = await fetch("/__demo/reset", { method: "POST" });
        if (!result.ok) throw Error("reset");
        for (const key of Object.keys(localStorage)) {
          if (key === sessionKey || key === roleKey || key.startsWith("jawl:"))
            localStorage.removeItem(key);
        }
        for (const key of Object.keys(sessionStorage)) {
          if (key.startsWith("jawl-transfer:")) sessionStorage.removeItem(key);
        }
        location.reload();
      } catch {
        status.textContent = "האיפוס נכשל / Reset failed";
        reset.disabled = false;
      }
    };
    bar.append(title, label, reset, status);
    document.body.prepend(bar);
  });
})();
