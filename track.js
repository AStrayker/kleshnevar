(function () {
  function pageName() {
    const last = location.pathname.split("/").filter(Boolean).pop() || "index.html";
    return last.split("?")[0];
  }
  function finish() {
    if (typeof window.KV_TRACK_THEN === "function") window.KV_TRACK_THEN();
  }
  async function run() {
    const secrets = (window.KLESHNEVAR_SECRETS && window.KLESHNEVAR_SECRETS.firebase) || {};
    if (!secrets.apiKey || !window.firebase || !firebase.firestore) {
      finish();
      return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(secrets);
      const db = firebase.firestore();
      const path = pageName();
      const key = "kv-visit-" + path;
      let seen = false;
      try { seen = sessionStorage.getItem(key) === "1"; }
      catch (err) { seen = false; }
      if (!seen) {
        const day = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Europe/Kyiv",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date());
        await db.collection("statsDays").doc(day).set({
          counts: {
            [path]: firebase.firestore.FieldValue.increment(1),
          },
        }, { merge: true });
        try { sessionStorage.setItem(key, "1"); }
        catch (err) {}
      }
    } catch (err) {
      console.warn("visit", err);
    }
    finish();
  }
  run();
})();
