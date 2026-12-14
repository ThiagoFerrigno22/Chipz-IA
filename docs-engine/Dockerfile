FROM python:3.12-slim
RUN pip install --no-cache-dir python-docx==1.2.0 openpyxl==3.1.5 python-pptx==1.0.2 reportlab==4.4.9
COPY render.py /opt/chipz/render.py
USER 65534:65534
ENTRYPOINT ["python", "-B", "/opt/chipz/render.py"]
