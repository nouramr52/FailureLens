# One image for both demo services (standard library only). Person 4.
# The checkout/config.py baked in here is the Git version being tested.
FROM python:3.12-slim
WORKDIR /app
COPY checkout ./checkout
COPY payment ./payment
ENV PYTHONUNBUFFERED=1
