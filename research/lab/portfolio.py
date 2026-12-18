"""The example portfolio used by the dashboard and the CLI."""

import pandas as pd

# Illustrative clean prices, not live quotes: the dashboard lets you edit them.
EXAMPLE_PORTFOLIO = pd.DataFrame(
    {
        "Bond": ["T 2.25 08/15/27", "T 1.75 11/15/29", "T 3.00 02/15/34", "T 4.50 05/15/38"],
        "Market Price": [98.40, 92.10, 89.75, 96.90],
    }
)
