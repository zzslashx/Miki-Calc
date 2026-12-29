// Discord crafting loop. Paste into the Discord browser tab's developer console.
// Start: craftLoop.start()   Stop: craftLoop.stop()
(() => {
  if (window.craftLoop?.running) {
    console.info("Craft loop already running. Use craftLoop.stop() to stop it.");
    return;
  }

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const buttonText = button => (button.innerText || button.getAttribute("aria-label") || "").trim();

  function latestMessageContaining(phrase) {
    const messages = [...document.querySelectorAll('[id^="chat-messages-"]')]
      .filter(el => el.innerText?.includes(phrase));
    return messages.at(-1) || null;
  }

  function findButton(message, predicate) {
    if (!message) return null;
    return [...message.querySelectorAll("button")].find(button =>
      !button.disabled && predicate(buttonText(button))
    ) || null;
  }

  async function waitForButton(phrase, predicate, timeoutMs = 5000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const message = latestMessageContaining(phrase);
      const button = findButton(message, predicate);
      if (button) return button;
      await sleep(300);
    }
    return null;
  }

  const controller = {
    running: false,
    async start() {
      if (this.running) return;
      this.running = true;
      console.info("Craft loop started. Run craftLoop.stop() to stop.");
      try {
        while (this.running) {
          // Refresh status, then collect completed items if the button is present.
          const statusRefresh = await waitForButton(
            "Crafting Status", text => /^Refresh$/i.test(text), 5000
          );
          if (!statusRefresh) throw new Error("Could not find the Crafting Status Refresh button.");
          statusRefresh.click();
          await sleep(1200);
