# When do retained features determine peer means in temporal bipartite networks?

Ehsan Moradi, University of Calgary

This repository contains the replication files for the paper. The study asks when a predictor can recover the mean profile of an item's other users after the current item total is lost. The experiments compare recovered decisions with those of the same predictor using intact inputs.

## Verify the recorded results

Use Python 3.10 or later and Node.js 22 or later. Both programs use only standard libraries. From the repository root, run

```sh
cd replication
python verify.py
```

This offline check verifies the saved files and results. For a fresh replay using the frozen models, run the following command from the same directory with internet access.

```sh
python verify.py --replay
```

The replay fetches the public event files separately. It does not retrain the models or rerun the timing experiment. See the [replication guide](replication/README.md) for dataset provenance, table references, refitting and timing instructions.

The files in [replication](replication/) match the contents of the paper's replication archive. Keep their original line endings when checking [SHA256SUMS](replication/SHA256SUMS).
