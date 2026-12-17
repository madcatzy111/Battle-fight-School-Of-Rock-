# Coastline import script safeguard

The existing `IMPORT_TO_GITHUB.sh` from the earlier ZIP deleted the branch's `scripts/` directory before copying source files, which would remove `scripts/check-coastline-dist.mjs` and break the verification workflow. The revised import package preserves `scripts/` and the existing `.github/` workflow files, while importing Coastline game source to the isolated branch. The ZIP still needs to be pushed from a machine with GitHub network access and authorization; the full game source has not yet been uploaded.
