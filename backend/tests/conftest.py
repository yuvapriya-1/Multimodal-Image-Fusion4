import os
import tempfile

# Must be set before the app module is imported.
os.environ.setdefault("DATA_DIR", tempfile.mkdtemp(prefix="fusionscan-test-"))
os.environ["AUTH_REQUIRED"] = "false"
os.environ["USE_FIREBASE"] = "false"
os.environ["ANTHROPIC_API_KEY"] = ""  # chat tests use the offline FAQ
os.environ.setdefault("RESNET_WEIGHTS", "imagenet")  # use RESNET_WEIGHTS=random when offline
