import { THRESHOLDS } from "../engine/thresholds";

const pct = (value: number, digits = 0) => `${(value * 100).toFixed(digits)}%`;
const pp = (value: number, digits = 0) => `${(value * 100).toFixed(digits)} pp`;

export function Methodology() {
  const t = THRESHOLDS;
  const maxFileMb = t.maxFileBytes / (1024 * 1024);

  return (
    <section
      className="card methodology"
      id="methodology"
      data-testid="methodology"
      aria-labelledby="methodology-heading"
    >
      <h2 id="methodology-heading">Methodology — how LeakLens decides</h2>
      <p className="section-intro">
        LeakLens reports <strong>evidence</strong>, not proof: every finding flags a pattern that
        commonly inflates supervised scores and should be checked before the score is trusted. All
        numbers below are read from the same constants the audit engine uses
        (<code>src/engine/thresholds.ts</code>) and are written into every exported report under{" "}
        <code>config.thresholds</code>.
      </p>

      <div className="method-grid">
        <article className="method-step">
          <h3>
            <span className="step-num">1</span> Prepare the data
          </h3>
          <ul>
            <li>
              Supervised <strong>classification targets only</strong> (2–{t.maxTargetDistinct}{" "}
              classes). A numeric target is rejected as continuous when it has more than 5 distinct
              values and its distinct-to-row ratio exceeds {pct(t.maxTargetDistinctRatio)}.
            </li>
            <li>
              Rows with a missing target are left out of modelling (<code>analyzedRows</code> in
              the report) but stay in the dataset for structural checks and the cleaned CSV.
            </li>
            <li>
              The target and split column are never features. A split column is auto-detected when
              a non-target column has exactly two non-missing values matching train/test naming,
              or chosen manually by the user.
            </li>
            <li>
              Types are inferred per column: <strong>numeric</strong> when every non-missing cell
              is a finite number, <strong>categorical</strong> otherwise. Missing tokens: empty
              cell, <code>NA</code>, <code>N/A</code>, <code>null</code>, <code>NaN</code>,{" "}
              <code>none</code>.
            </li>
            <li>
              Caps: {t.maxRows.toLocaleString("en-US")} rows, {t.maxColumns} columns,{" "}
              {maxFileMb} MB.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">2</span> Probe model (from-scratch CART tree)
          </h3>
          <ul>
            <li>
              A single classification tree written from scratch acts as a transparent,
              deterministic probe of how much a score depends on each column. Accuracy numbers
              characterise this probe, not a claim about state-of-the-art models.
            </li>
            <li>
              Splits are chosen by <strong>Gini gain</strong>. Numeric features split at the
              midpoint of any adjacent pair of distinct non-missing values (<code>x ≤ t</code> goes
              left). Categorical features use one-vs-rest splits over the {t.maxCategorySplits}{" "}
              most frequent categories (ties broken by code-unit name order).
            </li>
            <li>
              Missing numeric values route to the larger training child (ties go left); missing
              categorical values form their own <code>∅</code> category.
            </li>
            <li>
              Maximum depth {t.maxTreeDepth}; leaves predict the majority class (ties →
              lexicographically smallest label); a split is made only when gain is positive;
              features and candidates are scanned in a fixed order.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">3</span> Evaluation: stratified seeded k-fold
          </h3>
          <ul>
            <li>
              Fold count <code>k</code> = min(requested folds, smallest class count), at least 2;
              default k = {t.foldsDefault}. Cross-validation is skipped when analysed rows &lt;{" "}
              {t.minRowsForCv} or any class has fewer than 2 rows — the verdict then rests on
              structural rules only and is marked low confidence.
            </li>
            <li>
              Folds are assigned by a per-class Fisher–Yates shuffle (mulberry32 seeded from the
              run seed plus a named stream) followed by round-robin assignment, so per-class fold
              counts differ by at most one.
            </li>
            <li>
              The <strong>same fold assignment</strong> is reused for the baseline, every
              single-feature scan and every ablation, which makes all comparisons paired.
            </li>
            <li>
              Accuracy = pooled out-of-fold correct predictions ÷ analysed rows. The majority-class
              baseline is shown beside it. The 95% CI is a percentile bootstrap over the
              out-of-fold correctness vector with {t.bootstrapResamples} resamples.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">4</span> Single-feature shortcut vs permutation null
          </h3>
          <ul>
            <li>
              Each feature alone is scored with the same k-fold CV, giving accuracy{" "}
              <code>a_f</code>.
            </li>
            <li>
              The null shuffles the labels {t.permutationRuns} times (independent seeded stream per
              feature and permutation) and repeats the same single-feature CV; <code>q95</code> is
              the 95th percentile of those null accuracies.
            </li>
            <li>
              Flagged <strong>high</strong> when <code>a_f ≥ {pct(t.shortcutMinAccuracy)}</code>{" "}
              <em>and</em> <code>a_f &gt; q95</code>. A single feature can beat chance by picking
              lucky thresholds on small data, so the bar is relative to its own permutation
              distribution.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">5</span> Leave-one-feature-out ablation
          </h3>
          <ul>
            <li>
              For each feature (up to {t.maxAblationFeatures}; if the dataset is wider, the top{" "}
              {t.maxAblationFeatures} by single-feature accuracy are ablated and the report notes
              the cap), the identical CV is re-run without that feature:{" "}
              <code>delta = Acc(all) − Acc(without)</code>.
            </li>
            <li>
              Uncertainty is a <strong>paired bootstrap</strong> over the same resampled rows and
              the same out-of-fold correctness vectors ({t.bootstrapResamples} resamples, seeded
              stream per feature) → 95% CI of delta.
            </li>
            <li>
              Flagged when <code>delta ≥ {pp(t.ablationFlagDelta)}</code> and the CI lower bound
              is above 0; <strong>high</strong> at <code>≥ {pp(t.ablationHighDelta)}</code>,
              otherwise medium.
            </li>
            <li>
              A legitimately predictive feature can also lower accuracy when removed. That is why
              the bar is {pp(t.ablationFlagDelta)} and every finding asks when and how the column
              was recorded.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">6</span> Ranking, verdict and confidence
          </h3>
          <ul>
            <li>
              Findings are ordered by severity (high → medium → low → info), then by effect size,
              then by finding id.
            </li>
            <li>
              Verdict: <code>leak_detected</code> if any high-severity finding exists;{" "}
              <code>suspicious</code> if any medium-severity finding exists; otherwise{" "}
              <code>no_strong_signals</code>.
            </li>
            <li>
              The result is marked <strong>low confidence</strong> when CV was skipped, analysed
              rows &lt; {t.lowConfidenceRows}, or the smallest class has fewer than{" "}
              {t.foldsDefault} rows.
            </li>
          </ul>
        </article>

        <article className="method-step">
          <h3>
            <span className="step-num">7</span> Determinism and privacy
          </h3>
          <ul>
            <li>
              One explicit seed (default {t.seedDefault}) drives named RNG streams for folds, each
              permutation null, the baseline CI and each per-feature delta CI. There is no{" "}
              <code>Math.random</code> and no clock or timestamp inside the report.
            </li>
            <li>
              Identical CSV, target, split choice, seed and fold count produce a byte-identical
              JSON report.
            </li>
            <li>
              Everything runs in the browser tab: no upload, no API, no font or CDN. The production
              build ships <code>Content-Security-Policy: connect-src &apos;none&apos;</code>, so
              the browser itself blocks network calls.
            </li>
          </ul>
        </article>
      </div>

      <h3 className="method-subhead" id="method-rules">
        Structural rules (deterministic)
      </h3>
      <p className="section-intro">
        These checks are rule-based and independent of the probe model. Severity says how strongly
        a pattern usually points at a problem, not how certain the explanation is.
      </p>
      <div className="table-scroll">
        <table className="data-table rule-table" data-testid="methodology-rules">
          <thead>
            <tr>
              <th scope="col">Finding check</th>
              <th scope="col">Rule</th>
              <th scope="col">Trigger and severity</th>
              <th scope="col">How to read it / fix</th>
            </tr>
          </thead>
          <tbody>
            <tr id="method-duplicate_rows">
              <th scope="row">
                Duplicate rows
                <br />
                <code>duplicate_rows</code>
              </th>
              <td>
                Rows that are byte-identical across all columns; the first occurrence is kept and
                later copies are counted.
              </td>
              <td>
                high ≥ {pct(t.duplicateHighFraction)} of rows; medium ≥{" "}
                {pct(t.duplicateMediumFraction)}; low when any duplicates exist.
              </td>
              <td>
                Copies can land on both sides of a train/test split so a model scores memorised
                rows. De-duplicate before splitting (the cleaned CSV export does this).
              </td>
            </tr>
            <tr id="method-duplicate_features">
              <th scope="row">
                Duplicate features
                <br />
                <code>duplicate_features</code>
              </th>
              <td>
                Non-target, non-split columns with more than one distinct value whose trimmed
                values are identical in every row.
              </td>
              <td>medium</td>
              <td>
                The same information is counted twice; keep the first column and drop the copies
                (pre-checked in the export).
              </td>
            </tr>
            <tr id="method-constant_column">
              <th scope="row">
                Constant column
                <br />
                <code>constant_column</code>
              </th>
              <td>Non-target, non-split column with at most one distinct non-missing value.</td>
              <td>low</td>
              <td>Cannot carry signal; safe to drop.</td>
            </tr>
            <tr id="method-id_like">
              <th scope="row">
                ID-like column
                <br />
                <code>id_like</code>
              </th>
              <td>
                Uniqueness ≥ {pct(t.idLikeUniqueRatio)} computed on <em>distinct rows</em> (exact
                duplicates removed), with ≥ {t.idLikeMinRows} non-missing rows, <strong>and</strong>{" "}
                at least one identifier signal: a name token matching{" "}
                <code>id|uuid|guid|index|idx|row|key|code</code>, a consecutive integer sequence, or
                a fixed-prefix + number pattern.
              </td>
              <td>medium</td>
              <td>
                Row identifiers carry no repeatable signal but act as memorisation keys when rows
                are shared across splits. Exclude them from features; keep only as a key.
              </td>
            </tr>
            <tr id="method-single_feature_shortcut">
              <th scope="row">
                Single-feature shortcut
                <br />
                <code>single_feature_shortcut</code>
              </th>
              <td>
                One feature alone reaches accuracy <code>a_f</code> ≥{" "}
                {pct(t.shortcutMinAccuracy)} <em>and</em> above the 95th percentile of{" "}
                {t.permutationRuns} seeded label permutations (step 4).
              </td>
              <td>high</td>
              <td>
                A single column that nearly determines the label is usually an identifier, a
                post-outcome field or a proxy for the target. Check when it was recorded.
              </td>
            </tr>
            <tr id="method-train_test_contamination">
              <th scope="row">
                Train/test contamination
                <br />
                <code>train_test_contamination</code>
              </th>
              <td>
                Requires a split column. Row signature = every value except the split and target
                columns. Any signature appearing in two or more split groups is an overlap; the
                finding reports overlapping rows and shared signatures.
              </td>
              <td>high when any overlap exists</td>
              <td>
                The same example in train and test measures memorisation. De-duplicate or re-split
                by entity, then re-run.
              </td>
            </tr>
            <tr id="method-class_imbalance">
              <th scope="row">
                Class imbalance
                <br />
                <code>class_imbalance</code>
              </th>
              <td>The smallest class is &lt; {pct(t.imbalanceMinorityShare)} of analysed rows.</td>
              <td>low (note only)</td>
              <td>
                Accuracy can look high while the minority class is missed; compare against the
                majority baseline and report per-class metrics.
              </td>
            </tr>
            <tr id="method-ablation_culprit">
              <th scope="row">
                Ablation culprit
                <br />
                <code>ablation_culprit</code>
              </th>
              <td>
                Removing the feature drops CV accuracy by <code>delta ≥ {pp(t.ablationFlagDelta)}</code>{" "}
                with a paired bootstrap 95% CI lower bound above 0 (step 5).
              </td>
              <td>
                high ≥ {pp(t.ablationHighDelta)}, otherwise medium
              </td>
              <td>
                The probe leans on this column. Confirm it would be known before the outcome is
                recorded; if not, drop it and re-run. The cleaned CSV export can remove it.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 className="method-subhead">Decision thresholds in force</h3>
      <div className="table-scroll">
        <table className="data-table thresholds-table" data-testid="methodology-thresholds">
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col">Value</th>
              <th scope="col">Used for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Default seed</td>
              <td>{t.seedDefault}</td>
              <td>Named RNG streams for folds, permutations and bootstrap resamples.</td>
            </tr>
            <tr>
              <td>Folds (k)</td>
              <td>
                default {t.foldsDefault}, min 2, k = min(k, smallest class)
              </td>
              <td>Stratified cross-validation; identical folds reused for every comparison.</td>
            </tr>
            <tr>
              <td>CV viability</td>
              <td>
                ≥ {t.minRowsForCv} analysed rows and ≥ 2 per class
              </td>
              <td>Below this, CV and ablation are skipped and the verdict is low confidence.</td>
            </tr>
            <tr>
              <td>Low-confidence warning</td>
              <td>
                &lt; {t.lowConfidenceRows} rows, or smallest class &lt; {t.foldsDefault} rows, or CV
                skipped
              </td>
              <td>Marks the report as low confidence.</td>
            </tr>
            <tr>
              <td>Bootstrap resamples</td>
              <td>{t.bootstrapResamples}</td>
              <td>95% percentile CI for baseline accuracy and paired CI for each ablation delta.</td>
            </tr>
            <tr>
              <td>Permutation runs</td>
              <td>{t.permutationRuns} per feature</td>
              <td>Null distribution for the single-feature shortcut test.</td>
            </tr>
            <tr>
              <td>Single-feature shortcut</td>
              <td>
                a_f ≥ {pct(t.shortcutMinAccuracy)} and a_f &gt; permutation 95th percentile
              </td>
              <td>High-severity shortcut finding.</td>
            </tr>
            <tr>
              <td>Ablation flag</td>
              <td>
                delta ≥ {pp(t.ablationFlagDelta)} and 95% CI lower bound &gt; 0
              </td>
              <td>Medium-severity ablation finding.</td>
            </tr>
            <tr>
              <td>Ablation high</td>
              <td>delta ≥ {pp(t.ablationHighDelta)}</td>
              <td>High-severity ablation finding.</td>
            </tr>
            <tr>
              <td>Duplicate rows</td>
              <td>
                medium ≥ {pct(t.duplicateMediumFraction)}, high ≥{" "}
                {pct(t.duplicateHighFraction)}, low &gt; 0
              </td>
              <td>Severity of the duplicate-rows finding.</td>
            </tr>
            <tr>
              <td>ID-like column</td>
              <td>
                ≥ {pct(t.idLikeUniqueRatio)} unique on distinct rows, ≥ {t.idLikeMinRows}{" "}
                non-missing rows
              </td>
              <td>ID-like check (with an identifier pattern match).</td>
            </tr>
            <tr>
              <td>Class imbalance</td>
              <td>minority share &lt; {pct(t.imbalanceMinorityShare)}</td>
              <td>Low-severity note only.</td>
            </tr>
            <tr>
              <td>Tree shape</td>
              <td>
                depth {t.maxTreeDepth}, min leaf {t.minLeaf}, top {t.maxCategorySplits} categories
                per split
              </td>
              <td>Probe model.</td>
            </tr>
            <tr>
              <td>Ablation cap</td>
              <td>{t.maxAblationFeatures} features</td>
              <td>
                Wider datasets ablate the top features by single-feature accuracy; the report notes
                the cap.
              </td>
            </tr>
            <tr>
              <td>Target scope</td>
              <td>
                2–{t.maxTargetDistinct} classes; numeric target rejected if &gt; 5 distinct values
                and distinct ratio &gt; {pct(t.maxTargetDistinctRatio)}
              </td>
              <td>Classification-only guard.</td>
            </tr>
            <tr>
              <td>Data caps</td>
              <td>
                {t.maxRows.toLocaleString("en-US")} rows, {t.maxColumns} columns, {maxFileMb} MB
              </td>
              <td>Upload limits.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3 className="method-subhead">Limits — what LeakLens does not claim</h3>
      <ul className="method-limits">
        <li>
          <strong>Evidence, not proof.</strong> A flag means &ldquo;check this before trusting the
          score&rdquo;; a strong legitimate feature can also produce a large ablation drop.
        </li>
        <li>
          <strong>Classification only.</strong> Continuous targets are rejected with an explicit
          message.
        </li>
        <li>
          <strong>Exact duplicates only.</strong> Near-duplicates are not detected.
        </li>
        <li>
          <strong>One probe model.</strong> Results characterise this deterministic CART tree, not
          every possible model or split.
        </li>
        <li>
          <strong>Fixed, public thresholds.</strong> They are tuned so the bundled planted-leak and
          clean-control fixtures separate cleanly at the same settings; on other datasets they are
          a starting point for investigation.
        </li>
        <li>
          <strong>Runtime.</strong> The audit runs synchronously in the tab with the caps above;
          large inputs take longer.
        </li>
      </ul>
    </section>
  );
}
