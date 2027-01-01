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
    console.info(`Submitting slash command: ${command}`);
    const getComposer = () => [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    let composer = getComposer();
    if (!composer) throw new Error(`Could not find the Discord message box for ${command}.`);

    const currentText = composer.innerText.trim();
    const leftoverCommand = /^[\/\s'"`]*(?:mine|fish|raid|cards(?:\s+(?:pull|duel\s+ranked))?|craft(?:\s+(?:status|cook(?:\s+nacho)?))?|craftcook(?:\s+nacho)?)(?:[\/\s'"`]*(?:mine|fish|raid|cards(?:\s+(?:pull|duel\s+ranked))?|craft(?:\s+(?:status|cook(?:\s+nacho)?))?|craftcook(?:\s+nacho)?))*[\/\s'"`]*$/i;
    if (currentText) {
      if (!leftoverCommand.test(currentText)) {
        throw new Error("Message box has other unsent text; leaving it untouched.");
      }
      composer.focus();
      document.execCommand("selectAll");
      document.execCommand("delete");
    }

    composer = getComposer();
    composer.focus();
    document.execCommand("insertText", false, command);
    await sleep(700);

    const commandName = command.trim().split(/\s+/).at(-1).replace(/^\//, "").toLowerCase();
    const suggestion = [...document.querySelectorAll('[role="option"], [role="menuitem"]')]
      .find(el => (el.innerText || el.getAttribute("aria-label") || "").toLowerCase().includes(commandName));
    if (!suggestion) throw new Error(`Could not find the ${command} command suggestion.`);

    for (let i = 0; i < 2; i++) {
      composer = getComposer();
      if (!composer) throw new Error(`Could not refocus the message box for ${command}.`);
      composer.focus();
      composer.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter", code: "Enter", keyCode: 13, which: 13,
        bubbles: true, cancelable: true
      }));
      composer.dispatchEvent(new KeyboardEvent("keyup", {
        key: "Enter", code: "Enter", keyCode: 13, which: 13,
        bubbles: true, cancelable: true
      }));
      if (i === 0) await sleep(500);
    }
  }

  async function sendCraftCookNacho() {
    console.info("Submitting /craft cook, then the nacho argument.");
    const getComposer = () => [...document.querySelectorAll('[role="textbox"][contenteditable="true"]')]
      .filter(el => el.getClientRects().length && !el.getAttribute("aria-disabled"))
      .at(-1);
    let composer = getComposer();
    if (!composer) throw new Error("Could not find the Discord message box for /craft cook.");

    const currentText = composer.innerText.trim();
    const leftover = /^[\/\s'"`]*(?:mine|fish|raid|cards(?:\s+(?:pull|duel\s+ranked))?|craft(?:\s+(?:status|cook(?:\s+nacho)?))?|craftcook(?:\s+nacho)?)(?:[\/\s'"`]*(?:mine|fish|raid|cards(?:\s+(?:pull|duel\s+ranked))?|craft(?:\s+(?:status|cook(?:\s+nacho)?))?|craftcook(?:\s+nacho)?))*[\/\s'"`]*$/i;
    if (currentText) {
      if (!leftover.test(currentText)) throw new Error("Message box has other unsent text; leaving it untouched.");
      composer.focus();
      document.execCommand("selectAll");
      document.execCommand("delete");
    }

    composer = getComposer();
    composer.focus();
    document.execCommand("insertText", false, "/craft cook");
    await sleep(700);
    const suggestion = [...document.querySelectorAll('[role="option"], [role="menuitem"]')]
      .find(el => /craft\s+cook/i.test(el.innerText || el.getAttribute("aria-label") || ""));
    if (!suggestion) throw new Error("Could not find the /craft cook command suggestion.");
    suggestion.click();
    await sleep(500);

    composer = getComposer();
    if (!composer) throw new Error("Could not find the nacho argument field.");
    composer.focus();
    document.execCommand("insertText", false, "nacho");
    await sleep(300);
    composer.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true
    }));
    composer.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true
    }));
    await sleep(500);

    const remainingText = getComposer()?.innerText.trim() || "";
    if (remainingText) {
      const send = [...document.querySelectorAll("button")].find(button => {
        const label = `${button.getAttribute("aria-label") || ""} ${button.getAttribute("title") || ""}`;
        return /send message/i.test(label) && !button.disabled;
      });
      if (send) send.click();
      else throw new Error("nacho remained in the composer and no Send button was found.");
    }
  }

  async function waitForNewPrompt(phrase, oldPrompt, timeoutMs = 60000) {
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
    console.info("Clicking first available rock button.");
    rockButton.click();
  }

  function isBlueButton(button) {
    const color = getComputedStyle(button).backgroundColor;
    const rgb = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (!rgb) return false;
    const red = Number(rgb[1]), green = Number(rgb[2]), blue = Number(rgb[3]);
    return blue > 140 && blue - Math.max(red, green) > 35;
  }

  async function fishOnce() {
    const phrase = "Fishing -";
    const oldPrompt = latestMessageContaining(phrase);
    await sendSlashCommand("/fish");
    const prompt = await waitForNewPrompt(phrase, oldPrompt);
    if (!prompt) throw new Error("No new fishing prompt appeared.");

    await sleep(6700);
    const end = Date.now() + 12000;
    while (Date.now() < end) {
      const currentPrompt = latestMessageContaining(phrase);
      if (currentPrompt && currentPrompt !== oldPrompt) {
        const blueButton = [...currentPrompt.querySelectorAll("button")]
          .find(button => !button.disabled && /^Reel in$/i.test(buttonText(button)) && isBlueButton(button));
        if (blueButton) {
          console.info("Clicking blue Reel in button.");
          blueButton.click();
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
    await sendSlashCommand("/cards pull");
    const card = await waitForNewPrompt(phrase, oldCard, 60000);
    if (!card) throw new Error("No new card appeared.");

    const nameMatch = card.innerText.match(/You got\s+(.+?)\s+from\b/i);
    const cardName = nameMatch?.[1]?.trim() || null;
    if (cardName?.toLowerCase() === "mew") {
      console.info("Kept Mew; did not recycle it.");
      return;
    }

    const recycle = findButton(card, text => /^Recycle$/i.test(text));
    if (!recycle) throw new Error(`Could not find Recycle${cardName ? ` for ${cardName}` : " for the card"}.`);
    console.info(cardName ? `Clicking Recycle for ${cardName}.` : "Clicking Recycle for unreadable card.");
    recycle.click();
  }

  async function raidOnce() {
    await sendSlashCommand("/raid");
    const view = await waitForButton("Pick a Fight", text => /^View$/i.test(text), 60000);
    if (!view) throw new Error("No raid View button appeared.");
    console.info("Clicking first raid View button.");
    view.click();

    const fightBoss = await waitForLatestButton(
      (text, button) => /^Fight boss$/i.test(text) && isBlueButton(button), 60000
    );
    if (!fightBoss) throw new Error("No blue Fight boss button appeared.");
    console.info("Clicking blue Fight boss button.");
    fightBoss.click();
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
      let nextFishAt = Date.now() + 8 * 60 * 1000;
      let nextCardPullAt = Date.now() + 10 * 60 * 1000;
      let nextRaidAt = Date.now() + 60 * 60 * 1000;
      let nextRankedDuelAt = Date.now() + 60 * 1000;
      console.info("Craft loop started. /mine and /fish every 8 minutes; /cards pull every 10 minutes; /cards duel ranked every minute; /raid every hour. It will retry after timeouts. Run craftLoop.stop() to stop.");

      const runDueTasks = async () => {
        if (!isCurrentRun()) return;
        const retryAt = () => Date.now() + 60 * 1000;
        if (Date.now() >= nextMineAt) {
          try {
            await mineOnce();
            nextMineAt = Date.now() + 8 * 60 * 1000;
          } catch (error) {
            console.warn(`Mining timed out or failed; retrying in about 1 minute: ${error.message}`);
            nextMineAt = retryAt();
          }
        }
        if (isCurrentRun() && Date.now() >= nextFishAt) {
          try {
            await fishOnce();
            nextFishAt = Date.now() + 8 * 60 * 1000;
          } catch (error) {
            console.warn(`Fishing timed out or failed; retrying in about 1 minute: ${error.message}`);
            nextFishAt = retryAt();
          }
        }
        if (isCurrentRun() && Date.now() >= nextCardPullAt) {
          try {
            await pullCardOnce();
            nextCardPullAt = Date.now() + 10 * 60 * 1000;
          } catch (error) {
            console.warn(`Card pull timed out or failed; retrying in about 1 minute: ${error.message}`);
            nextCardPullAt = retryAt();
          }
        }
        if (isCurrentRun() && Date.now() >= nextRaidAt) {
          try {
            await raidOnce();
            nextRaidAt = Date.now() + 60 * 60 * 1000;
          } catch (error) {
            console.warn(`Raid timed out or failed; retrying in about 1 minute: ${error.message}`);
            nextRaidAt = retryAt();
          }
        }
        if (isCurrentRun() && Date.now() >= nextRankedDuelAt) {
          try {
            await sendSlashCommand("/cards duel ranked");
            nextRankedDuelAt = Date.now() + 60 * 1000;
            console.info("Sent /cards duel ranked.");
          } catch (error) {
            console.warn(`Ranked duel timed out or failed; retrying in about 1 minute: ${error.message}`);
            nextRankedDuelAt = retryAt();
          }
        }
      };

      try {
        while (isCurrentRun()) {
          try {
            const oldStatus = latestMessageContaining("Crafting Status");
            await sendSlashCommand("/craft status");
            const freshStatus = await waitForNewPrompt("Crafting Status", oldStatus, 60000);
            if (!isCurrentRun()) break;
            if (!freshStatus) throw new Error("No fresh Crafting Status card appeared.");
            const collectAll = findButton(
              freshStatus, text => /^Collect all$/i.test(text)
            );
            if (!isCurrentRun()) break;
            if (collectAll) {
              console.info("Clicking Collect all.");
              collectAll.click();
              const collectionFinished = await waitForButtonToDisappear(
                "Crafting Status", text => /^Collect all$/i.test(text), 60000
              );
              if (!isCurrentRun()) break;
              if (!collectionFinished) throw new Error("Collect all did not finish within 60 seconds.");
              await sleep(3000);
              if (!isCurrentRun()) break;
            }

            const oldCooking = latestMessageContaining("Crafting - Cooking");
            await sendCraftCookNacho();
            const freshCooking = await waitForNewPrompt("Crafting - Cooking", oldCooking, 60000);
            if (!isCurrentRun()) break;
            if (!freshCooking) throw new Error("No fresh Cooking card appeared.");
            const x1Button = findButton(
              freshCooking, text => /^(?:(?:x|×)\s*1|1\s*(?:x|×))$/i.test(text)
            );
            if (x1Button) {
              console.info("Clicking 1× to set Cooking to maximum.");
              x1Button.click();
              const maxCraft = await waitForButton(
                "Crafting - Cooking", text => /^Craft\s*×\s*3$/i.test(text), 10000
              );
              if (!maxCraft) throw new Error("Craft ×3 did not appear after selecting 1×.");
            }

            const currentCooking = latestMessageContaining("Crafting - Cooking");
            const craft = findButton(
              currentCooking, text => /^Craft\s*×\s*\d+$/i.test(text)
            );
            if (!isCurrentRun()) break;
            if (!craft) throw new Error("No available Cooking Craft button found.");
            console.info(`Clicking ${buttonText(craft)} Cooking craft button.`);
            craft.click();
          } catch (error) {
            if (!isCurrentRun()) break;
            console.warn(`Crafting step timed out or failed: ${error.message}. Waiting 20 seconds, then retrying.`);
            await sleep(20000);
            continue;
          }

          const craftDoneAt = Date.now() + 201000;
          while (isCurrentRun() && Date.now() < craftDoneAt) {
            await runDueTasks();
            if (!isCurrentRun()) break;
            await sleep(Math.min(1000, Math.max(100, craftDoneAt - Date.now())));
          }
          if (isCurrentRun()) await runDueTasks();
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
