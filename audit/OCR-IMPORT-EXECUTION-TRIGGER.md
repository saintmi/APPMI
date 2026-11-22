# Controlled OCR import execution

This marker triggers the existing manual OCR artifact import workflow on the development branch after the operator confirms the GitHub Environment secret is configured.

The workflow reuses original OCR artifact run 44848832170, verifies source integrity, and imports evidence only into Neon Development branch `br-billowing-cherry-a11u5dsk`. It does not modify canonical umat or peristiwa records.
