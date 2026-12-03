# Calculation methodology

Each estimate represents one tax-exclusive sale. Set d, r and m to the discount, combined percentage fees and desired margin divided by 100. Commission and payment processing both use discounted revenue as their base. Enter flat fees as amounts per unit.

| Result | Formula |
| --- | --- |
| Revenue R | list price × (1 − d) |
| Fixed cost K | product + shipping + packaging + advertising + fixed transaction fee + expected return cost + other expenses |
| Expenses | K + R × r |
| Estimated profit before income tax | R − expenses |
| Margin | 100 × profit / R |
| Return on product cost | 100 × profit / product cost |
| Break-even list price | K / ((1 − r) × (1 − d)) |
| List price for target profit T | (K + T) / ((1 − r) × (1 − d)) |
| List price for target margin m | K / ((1 − r − m) × (1 − d)) |

Python Decimal carries intermediate values at full working precision. Displayed amounts use two decimal places and half-up rounding. Required list prices round upward to the next cent to meet the target. Independently rounded fee lines may differ by a cent from the total. A zero cost or zero revenue makes the associated ratio undefined. A nonpositive pricing denominator returns null and the calculator shows “Not attainable.” A nonpositive baseline profit makes a percentage reduction undefined.

The status compares unrounded profit to zero before checking the seller's minimum margin. Low-margin products still count as profitable when their profit is positive. Dashboard averages weight each product equally and exclude undefined margins. Mean unit costs divide each expense component by the product count for the selected currency. Profiles override all profile-controlled costs during marketplace comparisons. Product cost, packaging, returns and the discount come from the selected product.

For 500 TRY with 200 product cost, 40 shipping, 10 packaging, 25 advertising and 15% commission, fixed costs are 275 and commission is 75. Expenses are 350, profit is 150, margin is 30%, ROI is 75%, and break-even list price is 323.53.

