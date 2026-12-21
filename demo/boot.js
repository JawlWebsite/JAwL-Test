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
    const label = document.createElement("label");
    const caption = document.createElement("span");
    label.append(caption);
    const picker = document.createElement("select");
    picker.style.cssText =
      "color-scheme:light;background:#fff;color:#172d24;max-inline-size:100%;width:auto;min-width:14rem";
    picker.add(new Option("", ""));
    for (const p of window.demoPeople) picker.add(new Option("", p.id));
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
    reset.style.cssText = "width:auto;flex:0 0 auto";
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    const hebrew = () => document.documentElement.lang === "he";
    const localize = () => {
      const he = hebrew();
      title.textContent = he ? "הדמיה מקומית" : "Local simulation";
      caption.textContent = he ? "זהות בהדמיה " : "Demo identity ";
      picker.options[0].textContent = he ? "אורח" : "Guest";
      window.demoPeople.forEach((p, i) => {
        const role =
          p.role === "founder"
            ? he
              ? "מייסדת (אימות מדומה)"
              : "Founder (mock MFA)"
            : he
              ? "חבר/ה"
              : "Member";
        picker.options[i + 1].textContent = (he ? p.he : p.en) + " · " + role;
      });
      reset.textContent = he ? "איפוס הדגמה" : "Reset demo";
    };
    new MutationObserver(localize).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
    localize();
    reset.onclick = async () => {
      if (
        !confirm(hebrew() ? "לאפס נתוני הדגמה?" : "Reset synthetic demo data?")
      )
        return;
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
        status.textContent = hebrew() ? "האיפוס נכשל" : "Reset failed";
        reset.disabled = false;
      }
    };
    bar.append(title, label, reset, status);
    document.body.prepend(bar);
  });
})();
