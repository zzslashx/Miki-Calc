// Discord crafting loop. Paste into the Discord browser tab's developer console. (Fish, mine, raid, card pull, craft)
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
      !button.disabled && predicate(buttonText(button), button)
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

  async function sendSlashCommand(command) {
    const composer = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    if (!composer) throw new Error(`Could not find the Discord message box for ${command}.`);

    composer.focus();
    document.execCommand("insertText", false, command);
    await sleep(700);

    const commandName = command.slice(1).toLowerCase();
    const suggestion = [...document.querySelectorAll('[role="option"], [role="menuitem"]')]
      .find(el => (el.innerText || el.getAttribute("aria-label") || "").toLowerCase().includes(commandName));
    if (!suggestion) throw new Error(`Could not find the ${command} command suggestion.`);
    suggestion.click();
    await sleep(400);

    const activeComposer = [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    if (!activeComposer) throw new Error(`Could not refocus the message box for ${command}.`);
    activeComposer.focus();
    activeComposer.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));
    activeComposer.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));
  }

  async function waitForNewPrompt(phrase, oldPrompt, timeoutMs = 15000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const prompts = [...document.querySelectorAll('[id^="chat-messages-"]')]
        .filter(el => el.innerText?.includes(phrase));
      const prompt = prompts.at(-1);
      if (prompt && prompt !== oldPrompt) return prompt;
      await sleep(300);
    }
    return null;
  }

  async function waitForLatestButton(predicate, timeoutMs = 15000) {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const messages = [...document.querySelectorAll('[id^="chat-messages-"]')].reverse();
      for (const message of messages) {
        const button = findButton(message, predicate);
        if (button) return button;
      }
      await sleep(300);
    }
    return null;
  }

  async function mineOnce() {
    const oldPrompt = latestMessageContaining("Mining - Choose a rock");
    await sendSlashCommand("/mine");
    const prompt = await waitForNewPrompt("Mining - Choose a rock", oldPrompt);
    if (!prompt) throw new Error("No new mine prompt appeared.");
    const rockButton = [...prompt.querySelectorAll("button")].find(button => !button.disabled);
    if (!rockButton) throw new Error("No usable rock button appeared.");
    rockButton.click();
    console.info("Mined by choosing the first available rock.");
  }

  function isBlueButton(button) {
    const classNames = typeof button.className === "string" ? button.className : "";
    if (/colorBrand|colorPrimary/i.test(classNames)) return true;
    const style = getComputedStyle(button);
    const colors = [style.backgroundColor, style.borderTopColor, style.borderRightColor,
      style.borderBottomColor, style.borderLeftColor];
    return colors.some(color => {
      const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (!rgb) return false;
      const red = Number(rgb[1]), green = Number(rgb[2]), blue = Number(rgb[3]);
      return blue > 120 && blue - Math.max(red, green) > 30;
    });
  }

  async function fishOnce() {
    const phrase = "Fishing - You cast your rod into the water";
    const oldPrompt = latestMessageContaining(phrase);
    await sendSlashCommand("/fish");
    const prompt = await waitForNewPrompt(phrase, oldPrompt);
    if (!prompt) throw new Error("No new fishing prompt appeared.");

    await sleep(5000);
    const end = Date.now() + 12000;
    while (Date.now() < end) {
      const currentPrompt = latestMessageContaining(phrase);
      if (currentPrompt && currentPrompt !== oldPrompt) {
        const blueButton = [...currentPrompt.querySelectorAll("button")]
          .find(button => !button.disabled && /^Reel in$/i.test(buttonText(button)) && isBlueButton(button));
        if (blueButton) {
          blueButton.click();
          console.info("Fished by clicking the blue Reel in button.");
          return;
        }
      }
      await sleep(300);
    }
    throw new Error("No blue Reel in button appeared; fishing step skipped.");
  }

  async function pullCardOnce() {
    const phrase = "You got a card!";
    const oldCard = latestMessageContaining(phrase);
    await sendSlashCommand("/cardspull");
    const card = await waitForNewPrompt(phrase, oldCard, 20000);
    if (!card) throw new Error("No new card appeared.");

    const nameMatch = card.innerText.match(/You got\s+(.+?)\s+from\b/i);
    const cardName = nameMatch?.[1]?.trim() || null;
    if (cardName?.toLowerCase() === "mew") {
      console.info("Kept Mew; did not recycle it.");
      return;
    }

    const recycle = findButton(card, text => /^Recycle$/i.test(text));
    if (!recycle) throw new Error(`Could not find Recycle${cardName ? ` for ${cardName}` : " for the card"}.`);
    recycle.click();
    console.info(cardName ? `Recycled ${cardName}.` : "Recycled the card; its name could not be read.");
  }

  async function raidOnce() {
    await sendSlashCommand("/raid");
    const view = await waitForButton("Pick a Fight", text => /^View$/i.test(text), 20000);
    if (!view) throw new Error("No raid View button appeared.");
    view.click();

    const fightBoss = await waitForLatestButton(
      (text, button) => /^Fight boss$/i.test(text) && isBlueButton(button), 20000
    );
    if (!fightBoss) throw new Error("No blue Fight boss button appeared.");
    fightBoss.click();
    console.info("Started the raid by clicking Fight boss.");
  }

  const controller = {
    running: false,
    runId: 0,
    async start() {
      if (this.running) return;
      this.running = true;
      const runId = ++this.runId;
      const isCurrentRun = () => this.running && this.runId === runId;
      let nextMineAt = Date.now() + 8 * 60 * 1000;
      let nextCardPullAt = Date.now() + 10 * 60 * 1000;
      let nextRaidAt = Date.now() + 60 * 60 * 1000;
      console.info("Craft loop started. /mine and /fish every 8 minutes; /cardspull every 10 minutes; /raid every hour. Run craftLoop.stop() to stop.");
      try {
        while (isCurrentRun()) {
          // Refresh status, then collect completed items if the button is present.
          const statusRefresh = await waitForButton(
            "Crafting Status", text => /^Refresh$/i.test(text), 5000
          );
          if (!isCurrentRun()) break;
          if (!statusRefresh) throw new Error("Could not find the Crafting Status Refresh button.");
          statusRefresh.click();
          const collectAll = await waitForButton(
            "Crafting Status", text => /^Collect all$/i.test(text), 6000
          );
          if (!isCurrentRun()) break;
          if (collectAll) {
            collectAll.click();
            console.info("Collected completed crafts; waiting for Discord to finish.");
            const collectionFinished = await waitForButtonToDisappear(
              "Crafting Status", text => /^Collect all$/i.test(text), 8000
            );
            if (!isCurrentRun()) break;
            if (!collectionFinished) {
              throw new Error("Collect all did not finish in time; loop stopped before Cooking refresh.");
            }
            await sleep(3000);
            if (!isCurrentRun()) break;
          }

          // Refresh the Cooking card and start the first available Cooking craft.
          const cookingRefresh = await waitForButton(
            "Crafting - Cooking", text => /^Refresh(?:\s*\(.*\))?$/i.test(text), 5000
          );
          if (!isCurrentRun()) break;
          if (!cookingRefresh) throw new Error("Could not find the Cooking Refresh button.");
          cookingRefresh.click();
          const craft = await waitForButton(
            "Crafting - Cooking", text => /^Craft\s*×\s*\d+$/i.test(text), 5000
          );
          if (!isCurrentRun()) break;
          if (!craft) throw new Error("No available Craft button found; loop stopped.");
          craft.click();
          console.info(`Started ${buttonText(craft)} Cooking craft; waiting for the craft timer.`);

          // Waits for the 20-second Cooking craft.
          await sleep(22000);
          if (isCurrentRun() && Date.now() >= nextMineAt) {
            nextMineAt = Date.now() + 8 * 60 * 1000;
            try {
              await mineOnce();
            } catch (error) {
              console.warn(`Mining step skipped: ${error.message}`);
            }
            if (isCurrentRun()) {
              try {
                await fishOnce();
              } catch (error) {
                console.warn(`Fishing step skipped: ${error.message}`);
              }
            }
          }
          if (isCurrentRun() && Date.now() >= nextCardPullAt) {
            nextCardPullAt = Date.now() + 10 * 60 * 1000;
            try {
              await pullCardOnce();
            } catch (error) {
              console.warn(`Card pull step skipped: ${error.message}`);
            }
          }
          if (isCurrentRun() && Date.now() >= nextRaidAt) {
            nextRaidAt = Date.now() + 60 * 60 * 1000;
            try {
              await raidOnce();
            } catch (error) {
              console.warn(`Raid step skipped: ${error.message}`);
            }
          }
        }
      } catch (error) {
        if (isCurrentRun()) {
          console.warn(`Craft loop stopped: ${error.message}`);
          this.running = false;
        }
      } finally {
        if (this.runId === runId) this.running = false;
      }
    },
    stop() {
      this.running = false;
      this.runId++;
      console.info("Craft loop stopping.");
    }
  };

  window.craftLoop = controller;
  console.info("Ready. Start with craftLoop.start(); stop with craftLoop.stop().");
})();
