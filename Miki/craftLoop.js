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

  async function waitForButtonToDisappear(phrase, predicate, timeoutMs = 8000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const message = latestMessageContaining(phrase);
      if (message && ![...message.querySelectorAll("button")]
        .some(button => predicate(buttonText(button)))) return true;
      await sleep(300);
    }
    return false;
  }

  async function mineOnce() {
    const oldPrompt = latestMessageContaining("Mining - Choose a rock");
    const composer = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    if (!composer) throw new Error("Could not find the Discord message box for /mine.");

    composer.focus();
    document.execCommand("insertText", false, "/mine");
    await sleep(700);

    const mineOption = [...document.querySelectorAll('[role="option"], [role="menuitem"]')]
      .find(el => /\/?mine\b/i.test(el.innerText || el.getAttribute("aria-label") || ""));
    if (!mineOption) throw new Error("Could not find the /mine command suggestion.");
    mineOption.click();
    await sleep(400);

    const activeComposer = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    if (!activeComposer) throw new Error("Could not refocus the Discord message box for /mine.");
    activeComposer.focus();
    activeComposer.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));
    activeComposer.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));

    const end = Date.now() + 15000;
    let rockButton = null;
    while (Date.now() < end) {
      const prompts = [...document.querySelectorAll('[id^="chat-messages-"]')]
        .filter(el => el.innerText?.includes("Mining - Choose a rock"));
      const prompt = prompts.at(-1);
      if (prompt && prompt !== oldPrompt) {
        rockButton = [...prompt.querySelectorAll("button")].find(button => !button.disabled) || null;
        if (rockButton) break;
      }
      await sleep(300);
    }
    if (!rockButton) throw new Error("No new mine prompt with a usable rock button appeared.");
    rockButton.click();
    console.info("Mined by choosing the first available rock.");
  }

  const controller = {
    running: false,
    async start() {
      if (this.running) return;
      this.running = true;
      let nextMineAt = Date.now() + 8 * 60 * 1000;
      console.info("Craft loop started. /mine will run every 8 minutes. Run craftLoop.stop() to stop.");
      try {
        while (this.running) {
          // Refresh status, then collect completed items if the button is present.
          const statusRefresh = await waitForButton(
            "Crafting Status", text => /^Refresh$/i.test(text), 5000
          );
          if (!statusRefresh) throw new Error("Could not find the Crafting Status Refresh button.");
          statusRefresh.click();
          const collectAll = await waitForButton(
            "Crafting Status", text => /^Collect all$/i.test(text), 6000
          );
          if (collectAll) {
            collectAll.click();
            console.info("Collected completed crafts; waiting for Discord to finish.");
            const collectionFinished = await waitForButtonToDisappear(
              "Crafting Status", text => /^Collect all$/i.test(text), 8000
            );
            if (!collectionFinished) {
              throw new Error("Collect all did not finish in time; loop stopped before Smithing refresh.");
            }
            await sleep(3000);
          }

          // Refresh the Smithing card and start the first available Glass craft.
          const smithRefresh = await waitForButton(
            "Crafting - Smithing", text => /^Refresh(?:\s*\(.*\))?$/i.test(text), 5000
          );
          if (!smithRefresh) throw new Error("Could not find the Smithing Refresh button.");
          smithRefresh.click();
          const craft = await waitForButton(
            "Crafting - Smithing", text => /^Craft\s*×\s*\d+$/i.test(text), 5000
          );
          if (!craft) throw new Error("No available Glass Craft button found; loop stopped.");
          craft.click();
          console.info(`Started ${buttonText(craft)} Glass craft; waiting for the craft timer.`);

          // Gives the roughly 20-second craft time a little margin.
          await sleep(22000);
          if (this.running && Date.now() >= nextMineAt) {
            nextMineAt = Date.now() + 8 * 60 * 1000;
            try {
              await mineOnce();
            } catch (error) {
              console.warn(`Mining step skipped: ${error.message}`);
            }
          }
        }
      } catch (error) {
        console.warn(`Craft loop stopped: ${error.message}`);
        this.running = false;
      }
    },
    stop() {
      this.running = false;
      console.info("Craft loop stopping.");
    }
  };

  window.craftLoop = controller;
  console.info("Ready. Start with craftLoop.start(); stop with craftLoop.stop().");
})();
