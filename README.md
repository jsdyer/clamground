# Clam Grounds

[Explore the map and landings](https://coolcode.ca/clamground/). Choose a stretch of the Maritimes coast to explore DFO's soft-shell clam habitat model. Then choose a province, measure and year to compare the weight and value of Canada’s commercial clam landings.

<!-- coolcode:guide -->
Compare Nova Scotia and New Brunswick over the same years to see where DFO published landings or marked them x for confidentiality. In the 1931 cannery challenge, guess which county reported more canned cases, switch to landed barrels or dollars, then check the highlighted rows on page 84.
<!-- /coolcode:guide -->

[Browse annual clam landings by province or region](https://coolcode.ca/clamground/landings/). Each data build publishes the observation history, original source links and a project sitemap from the checked-in edition.

On the map, **Overview** clears the current point. **Return to example** takes you back to the last coast example, even after panning or inspecting another point.

In **Commercial landings**, choose two areas to read their figures for the same year. **Swap** changes which series appears on the chart and in the single-area download. Use Previous and Next to step through the years, or focus the selected bar and use the left and right arrow keys. Home and End jump to the first and last years. The comparison below uses the selected year as its endpoint. Moving earlier than the baseline moves the baseline back as well.

## Reading the habitat model

The DFO Maritimes region classified soft substrates and depths from 0 to 70 metres. A suitable polygon in a validated coastal sector means historical harvesting or enforcement records established clam presence somewhere in that sector. Unclassified space is left blank. The map uses a regional display copy generalized at 0.003 degrees; its edges are approximate. Where more than one class covers the same point, the readout marks the overlap and leaves the result unresolved. The official [shellfish closures map](https://www.dfo-mpo.gc.ca/shellfish-mollusques/cssp-map-eng.htm) provides harvesting closure information. Check applicable rules and advisories before harvesting.

The DFO layer and a clipped Natural Earth land outline load with the site, so exploring the map sends no coordinates to a map provider. Each coast in the menu opens a marked example, starting near Halifax. The class applies only to that point. Select another point to inspect its class, or choose the Maritimes overview to clear the example. A point outside the displayed polygons has no classification here.

## Reading the landings

The DFO seafisheries CSV reports all commercially landed species grouped as **Clams** in kilograms and nominal Canadian dollars. The analysis includes provincial rows plus national and Atlantic totals as separate series. Adding these totals to the individual provinces would double-count catch. Value per kilogram is the published value divided by landed weight, not a retail clam price. DFO uses province of landing and kilograms of live-weight equivalent. A hatched marker retains the source’s confidentiality flag (x). DFO suppresses the affected quantity or value to meet confidentiality requirements. Its dictionary supplies no per-cell threshold or explanation. Both Nova Scotia amounts in 2007 are flagged, so landed value per kilogram is also unavailable. [DFO data dictionary (CSV)](https://api-proxy.edh-cde.dfo-mpo.gc.ca/catalogue/records/6e16f703-9c57-46c9-9194-6573398c17e6/attachments/Data%20Dictionary.csv) A reported zero and a missing figure are distinct. CSV exports keep the numeric cells empty where appropriate and carry a separate status for weight and value. The area selected on the habitat map has no effect on province-wide statistics.

The annual release does not disaggregate ports, fleets or clam species. DFO documents that vessel losses reduced offshore harvesting capacity in 2007 and 2008 and that the fleet landed product in Grand Bank, Newfoundland and Labrador. For 2008, the offshore fishing-ground table gives 19,336 tonnes from Banquereau, while the provincial table gives 589,039 kg of all commercial clams landed in Nova Scotia. The difference illustrates how a bank and a landing province describe different parts of the trip. The table alone cannot attribute the Nova Scotia series or its 2015 increase to a particular event. [DFO offshore clam management plan](https://publications.gc.ca/collections/collection_2021/mpo-dfo/Fs104-40-2014-eng.pdf) · [DFO fishing-ground figures, Table 1](https://publications.gc.ca/collections/collection_2013/mpo-dfo/Fs70-5-2011-052-eng.pdf)

Select a second province or published total and a baseline year for a side-by-side history. The end year and measure come from the chart. The table compares endpoint changes and counts years with a usable figure. The annual comparison shows which years were withheld, missing or undefined at zero weight. A zero baseline or missing endpoint leaves the percentage unavailable. Download both series for the exact period with separate weight and value flags.

## The 1931 cannery challenge

[Play the first round](https://coolcode.ca/clamground/#cannery=1931&view=play) or [open the answer](https://coolcode.ca/clamground/#cannery=1931&view=answer). Compare Digby and Halifax, then try another pair. Only counties with printed figures for both landings and canned cases enter the guessing rounds. The comparison includes every county on the page. Swap between landed barrels, barrels used fresh and canned cases. Each bar is scaled to the larger figure in that column. A printed dash has no numeric value. The table gives no conversion factor between cases and barrels.

Check **1931 dollars** for the nominal value of the selected column. **See the original rows** highlights each figure on the scan. The [county dollar values](https://coolcode.ca/clamground/data/values-1931.json) were transcribed from the rows directly under the quantity totals. The offline build joins the two files by county, checks the row numbers, and embeds the totals for a quick start. If replacing the facsimile, verify the row positions in `web/cannery.mjs` against the new scan.

The address preserves the round and comparison to share or bookmark. The game keeps guesses in the browser and omits them from the link.

## The 1931 fishing districts

Choose among ten counties from Guysborough to Kings to read all 25 quantity rows on printed page 84 of Table I of the Dominion Bureau of Statistics’ *Fisheries Statistics, 1931*. The [original scan](https://publications.gc.ca/collections/collection_2018/statcan/24-201/CS24-201-1931-eng.pdf#page=87) is linked at printed page 84 (PDF page 87). The [single-page facsimile](https://coolcode.ca/clamground/data/fisheries-1931-p84.webp) opens alongside the transcribed figures. Queens reported 468 barrels landed, 173 barrels sold fresh and 295 cases canned. Hants and Kings have dashes throughout. The structured download preserves the source row numbers, barrel and case units, dashes and county totals. These archive records stay separate from the modern province-level series.

## Sources and refresh

- [DFO soft-shell clam habitat suitability](https://egisp.dfo-mpo.gc.ca/arcgis/rest/services/open_data_donnees_ouvertes/soft_shelled_clam_habitat_suitability/MapServer).
- [DFO commercial landings and supporting data dictionary](https://open.canada.ca/data/en/dataset/6e16f703-9c57-46c9-9194-6573398c17e6).
- [Natural Earth 1:50m land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/) supplies the regional orientation layer, clipped to the Maritimes. Leaflet is distributed under the BSD 2-clause licence in web/vendor/LICENSE.

The monthly GitHub Action resolves the latest English CSV from the federal catalogue, verifies the habitat classes and landing history, and publishes a complete snapshot. Both downloads must succeed before replacing the previous edition. The retrieval date records the download. The landings coverage ends in the last year supplied by DFO. Run `python3 scripts/refresh.py` to update the data, `python3 -m unittest discover -s tests`, `node --test tests/*.test.mjs` and `python3 scripts/build.py` to check and build the static site. All interactive selections stay in the browser.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/clamground/actions) with the [published freshness data](https://coolcode.ca/clamground/data/records.json).
<!-- /schedule-reliability -->
