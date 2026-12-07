/**
 * HKID Check Digit Calculation Logic & UI Controller
 */

(function (root) {
  const WEIGHTS = [9, 8, 7, 6, 5, 4, 3, 2];

  /**
   * Normalizes user HKID input by trimming whitespace and uppercasing.
   * @param {string} raw
   * @returns {string}
   */
  function normalizeHkidInput(raw) {
    return String(raw || "").trim().replace(/\s+/g, "").toUpperCase();
  }

  /**
   * Converts a single HKID prefix/digit character into its numeric value.
   * A-Z => 10..35, 0-9 => 0..9, Space => 36.
   * @param {string} ch
   * @returns {number}
   */
  function charToValue(ch) {
    if (ch === " ") {
      return 36;
    }
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      return code - 48;
    }
    if (code >= 65 && code <= 90) {
      return code - 55; // 'A' (65) -> 10
    }
    throw new Error(`Unsupported character: ${ch}`);
  }

  /**
   * Validates and calculates the HKID check digit along with a detailed step breakdown.
   * Accepts XX999999 (2 letters + 6 digits) or X999999 (1 letter + 6 digits).
   * @param {string} rawInput
   * @returns {object}
   */
  function calculateHkidCheckDigit(rawInput) {
    const normalized = normalizeHkidInput(rawInput);

    if (!normalized) {
      return {
        valid: false,
        error: "Please enter an HKID number in the format XX999999 (or X999999).",
      };
    }

    if (!/^[A-Z]{1,2}[0-9]{6}$/.test(normalized)) {
      return {
        valid: false,
        error:
          "Invalid format. Enter 2 letters + 6 digits (XX999999, e.g. AB123456) or 1 letter + 6 digits (e.g. G123456).",
      };
    }

    const isSingleLetter = normalized.length === 7;
    const padded = isSingleLetter ? " " + normalized : normalized;

    const terms = [];
    let weightedSum = 0;

    for (let i = 0; i < 8; i++) {
      const ch = padded[i];
      const value = charToValue(ch);
      const weight = WEIGHTS[i];
      const product = value * weight;
      weightedSum += product;

      terms.push({
        position: i + 1,
        char: ch,
        displayChar: ch === " " ? "Space" : ch,
        value,
        weight,
        product,
      });
    }

    const quotient = Math.floor(weightedSum / 11);
    const remainder = weightedSum % 11;
    const checkValue = (11 - remainder) % 11;
    const checkDigit = checkValue === 10 ? "A" : String(checkValue);

    return {
      valid: true,
      input: normalized,
      isSingleLetter,
      terms,
      weightedSum,
      quotient,
      remainder,
      checkValue,
      checkDigit,
      formattedCheckDigit: `(${checkDigit})`,
      fullHkid: `${normalized}(${checkDigit})`,
    };
  }

  // Export for Node.js tests if available
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      normalizeHkidInput,
      charToValue,
      calculateHkidCheckDigit,
    };
  }

  // Browser UI initialization
  if (typeof document === "undefined") {
    return;
  }

  const form = document.getElementById("hkid-form");
  const hkidInput = document.getElementById("hkid-input");
  const checkOutput = document.getElementById("check-digit-output");
  const statusEl = document.getElementById("hkid-status");
  const clearBtn = document.getElementById("clear-btn");
  const explanationBox = document.getElementById("explanation-box");
  const fullHkidBadge = document.getElementById("full-hkid-badge");

  const INITIAL_PLACEHOLDER_HTML = explanationBox.innerHTML;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderExplanation(result) {
    if (!result.valid) {
      explanationBox.innerHTML = `
        <div class="exp-summary is-error">
          <strong>Cannot Calculate:</strong> ${escapeHtml(result.error)}
        </div>
        <div class="exp-step">
          <h2>Expected HKID Format</h2>
          <p>
            An HKID number consists of <strong>2 uppercase letters + 6 digits</strong> (format <code>XX999999</code>, e.g. <code>WZ123456</code>) or <strong>1 uppercase letter + 6 digits</strong> (e.g. <code>G123456</code>).
          </p>
        </div>
      `;
      explanationBox.scrollTop = 0;
      return;
    }

    const prefixNote = result.isSingleLetter
      ? `Single-letter prefix detected: position 1 is padded with a <strong>Space</strong>, which has a value of <strong>36</strong>.`
      : `Two-letter prefix detected: both prefix positions are letters (<code>A = 10</code> through <code>Z = 35</code>).`;

    const tableRows = result.terms
      .map(
        (t) => `
        <tr>
          <td>${t.position}</td>
          <td>${escapeHtml(t.displayChar)}</td>
          <td>${t.value}</td>
          <td>${t.weight}</td>
          <td class="col-product">${t.product}</td>
        </tr>
      `
      )
      .join("");

    const sumEquation = result.terms.map((t) => t.product).join(" + ");
    const step4Text =
      result.remainder === 0
        ? `Remainder is <strong>0</strong>, so <code>(11 - 0) mod 11 = 0</code>.`
        : `<code>11 - ${result.remainder} = ${result.checkValue}</code>`;

    const specialCaseNote =
      result.checkValue === 10
        ? `<p>Because the resulting value is <strong>10</strong>, it is represented by the letter <strong>A</strong>.</p>`
        : `<p>Since the resulting value <strong>${result.checkValue}</strong> is between 0 and 9, the check digit is <strong>${result.checkDigit}</strong>.</p>`;

    const verifySum = result.weightedSum + result.checkValue;

    explanationBox.innerHTML = `
      <div class="exp-summary">
        Result for <strong>${escapeHtml(result.input)}</strong>: Check digit is <strong>${escapeHtml(result.formattedCheckDigit)}</strong> &rarr; Full HKID: <strong>${escapeHtml(result.fullHkid)}</strong>
      </div>

      <div class="exp-step">
        <h2>Step 1: Convert Characters to Numeric Values</h2>
        <p>Letters are mapped <code>A = 10</code> to <code>Z = 35</code>, digits keep their face value (<code>0–9</code>), and an empty first slot (Space) equals <code>36</code>.</p>
        <p>${prefixNote}</p>
      </div>

      <div class="exp-step">
        <h2>Step 2: Multiply by Position Weights (9 down to 2)</h2>
        <p>Each of the 8 positions is multiplied by its weight from 9 down to 2:</p>
        <table class="weights-table" aria-label="Weights and Products">
          <thead>
            <tr>
              <th>Pos</th>
              <th>Char</th>
              <th>Value</th>
              <th>Weight</th>
              <th>Product</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>
      </div>

      <div class="exp-step">
        <h2>Step 3: Compute the Weighted Sum</h2>
        <p>Add all 8 products together:</p>
        <div class="math-line">${sumEquation} = <strong>${result.weightedSum}</strong></div>
      </div>

      <div class="exp-step">
        <h2>Step 4: Divide by 11 (Modulus 11)</h2>
        <p>Find the remainder when the weighted sum is divided by 11:</p>
        <div class="math-line">${result.weightedSum} ÷ 11 = ${result.quotient} remainder <strong>${result.remainder}</strong> (${result.weightedSum} mod 11 = ${result.remainder})</div>
      </div>

      <div class="exp-step">
        <h2>Step 5: Determine the Check Digit</h2>
        <p>Subtract the remainder from 11 (modulo 11): ${step4Text}</p>
        ${specialCaseNote}
        <div class="math-line">Check Digit = <strong>${escapeHtml(result.formattedCheckDigit)}</strong></div>
      </div>

      <div class="exp-step">
        <h2>Verification</h2>
        <p>Including the check digit with weight 1 must be divisible by 11:</p>
        <div class="math-line">(${result.weightedSum} + ${result.checkValue} × 1) = ${verifySum} &rarr; ${verifySum} mod 11 = ${verifySum % 11}</div>
      </div>
    `;

    explanationBox.scrollTop = 0;
  }

  function handleCalculate(event) {
    event.preventDefault();
    const cleaned = normalizeHkidInput(hkidInput.value);
    hkidInput.value = cleaned;

    const result = calculateHkidCheckDigit(cleaned);

    if (!result.valid) {
      hkidInput.classList.add("is-invalid");
      statusEl.textContent = result.error;
      checkOutput.textContent = "( )";
      checkOutput.classList.remove("has-result");
      fullHkidBadge.hidden = true;
      fullHkidBadge.textContent = "";
      renderExplanation(result);
      return;
    }

    hkidInput.classList.remove("is-invalid");
    statusEl.textContent = "";
    checkOutput.textContent = result.formattedCheckDigit;
    checkOutput.classList.add("has-result");
    fullHkidBadge.textContent = result.fullHkid;
    fullHkidBadge.hidden = false;
    renderExplanation(result);
  }

  function handleClear() {
    hkidInput.value = "";
    hkidInput.classList.remove("is-invalid");
    statusEl.textContent = "";
    checkOutput.textContent = "( )";
    checkOutput.classList.remove("has-result");
    fullHkidBadge.hidden = true;
    fullHkidBadge.textContent = "";
    explanationBox.innerHTML = INITIAL_PLACEHOLDER_HTML;
    explanationBox.scrollTop = 0;
    hkidInput.focus();
  }

  // Keep input clean & uppercase as user types
  hkidInput.addEventListener("input", () => {
    const pos = hkidInput.selectionStart;
    const sanitized = hkidInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (hkidInput.value !== sanitized) {
      hkidInput.value = sanitized;
      if (typeof pos === "number") {
        const nextPos = Math.min(pos, sanitized.length);
        hkidInput.setSelectionRange(nextPos, nextPos);
      }
    }
    if (hkidInput.classList.contains("is-invalid")) {
      hkidInput.classList.remove("is-invalid");
      statusEl.textContent = "";
    }
  });

  form.addEventListener("submit", handleCalculate);
  clearBtn.addEventListener("click", handleClear);
})(typeof window !== "undefined" ? window : globalThis);
