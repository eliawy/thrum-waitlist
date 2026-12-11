// THRUM website settings. This is the only file you need to edit for the two things below.
window.THRUM_CONFIG = {
  // Sign-ups: paste the Google Apps Script "Web app URL" (ends in /exec) from backend/waitlist.gs.
  endpoint: "",

  // The machine in the hero.
  // New prototype? Export it as .glb, put it in assets/models/ and change "model".
  // No 3D model yet? Set model to "" and the page shows "image" instead (a photo or render).
  machine: {
    model: "assets/models/machine.glb",
    image: "assets/img/machine-window.webp",
    imageAlt: "The THRUM machine on a kitchen counter"
  }
};
