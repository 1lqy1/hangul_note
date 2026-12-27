FROM python:3.12-slim
WORKDIR /app
COPY index.html server.py nas-backup.js ./
ENV PYTHONUNBUFFERED=1 DATA_DIR=/data
EXPOSE 8080
CMD ["python","server.py"]
