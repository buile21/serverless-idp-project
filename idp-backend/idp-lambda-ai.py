import json
import boto3
import urllib.parse
import uuid
import datetime

# Khởi tạo client
textract = boto3.client('textract', region_name='us-east-1')
dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
table = dynamodb.Table('InvoicesData')
payments_table = dynamodb.Table('InvoicePayments')

def categorize_vendor(vendor_name):
    if not vendor_name:
        return "Khác"
    
    vendor_lower = vendor_name.lower()
    
    # Từ khóa phân loại (Khớp với các danh mục mặc định)
    rules = {
        "Đi lại": ["grab", "be ", "gojek", "taxi", "uber", "xanh sm", "airlines", "vietjet", "bamboo", "vinasun", "mai linh"],
        "Ăn uống": ["kfc", "mcdonald", "highland", "starbucks", "phúc long", "pizza", "nhà hàng", "quán", "food", "cafe", "coffee", "restaurant", "lotteria"],
        "Mua sắm": ["shopee", "tiki", "lazada", "amazon", "coopmart", "vinmart", "winmart", "bách hóa xanh", "bigc", "go!", "lotte", "aeon"],
        "Tiện ích": ["điện", "nước", "internet", "vnpt", "viettel", "fpt", "evn", "cấp nước", "chiếu sáng", "rác"],
        "Văn phòng phẩm": ["thiên long", "văn phòng phẩm", "fahasa", "nhà sách", "giấy", "hồng hà"]
    }
    
    for category, keywords in rules.items():
        if any(keyword in vendor_lower for keyword in keywords):
            return category
            
    return "Khác"

def lambda_handler(event, context):
    try:
        for record in event['Records']:
            message_body = json.loads(record['body'])
            if 'Records' not in message_body:
                continue
                
            s3_event = message_body['Records'][0]
            bucket_name = s3_event['s3']['bucket']['name']
            object_key = urllib.parse.unquote_plus(s3_event['s3']['object']['key'])
            
            print(f"Bắt đầu xử lý file bằng Textract AI: {object_key} từ {bucket_name}")

            # TRÍCH XUẤT EMAIL TỪ TÊN FILE (Ví dụ: uploads/nguyenvana@gmail.com/xyz.pdf)
            parts = object_key.split('/')
            user_email = parts[1] if len(parts) > 2 else 'unknown_user'
            
            # Gọi Textract AI (Tính năng Queries để đặt câu hỏi trực tiếp vào hóa đơn)
            response = textract.analyze_document(
                Document={'S3Object': {'Bucket': bucket_name, 'Name': object_key}},
                FeatureTypes=["QUERIES"],
                QueriesConfig={
                    "Queries": [
                        {"Text": "What is the invoice number?", "Alias": "invoice_number"},
                        {"Text": "What is the date?", "Alias": "date"},
                        {"Text": "What is the total amount?", "Alias": "total_amount"},
                        {"Text": "What is the vendor name or company name?", "Alias": "vendor_name"}
                    ]
                }
            )
            
            # Cấu trúc lại kết quả json
            extracted_data = {
                "invoice_number": None,
                "date": None,
                "total_amount": None,
                "vendor_name": None,
                "category": None
            }
            
            blocks = response['Blocks']
            for block in blocks:
                if block['BlockType'] == 'QUERY':
                    alias = block['Query']['Alias']
                    if 'Relationships' in block:
                        for rel in block['Relationships']:
                            if rel['Type'] == 'ANSWER':
                                answer_id = rel['Ids'][0]
                                for answer_block in blocks:
                                    if answer_block['Id'] == answer_id:
                                        extracted_data[alias] = answer_block['Text']
                                        
            # Phân loại tự động dựa trên tên NCC
            extracted_data['category'] = categorize_vendor(extracted_data.get('vendor_name'))
                                        
            print(f"Kết quả bóc tách thành công: {json.dumps(extracted_data, ensure_ascii=False)}")
            
            # Lưu vào DynamoDB
            document_id = str(uuid.uuid4())
            item = {
                'documentId': document_id,
                'userEmail': user_email, # GHI THÊM CỘT TÊN NGƯỜI SỞ HỮU
                'original_filename': object_key,
                'upload_time': datetime.datetime.now().isoformat(),
                'extracted_data': extracted_data
            }
            
            table.put_item(Item=item)
            
            # Phân tích toàn bộ Text để tìm từ khóa công nợ
            full_text = " ".join([block.get('Text', '').lower() for block in blocks if block['BlockType'] == 'LINE' or block['BlockType'] == 'WORD'])
            debt_keywords = [
                'ghi nợ', 'trả sau', 'chưa thanh toán', 'công nợ', 'còn nợ', 'nợ', 'due', 'unpaid', 'cần thanh toán', 'khoản vay',
                'ghi no', 'tra sau', 'chua thanh toan', 'cong no', 'con no', 'no', 'can thanh toan', 'khoan vay'
            ]
            
            is_unpaid = any(keyword in full_text for keyword in debt_keywords)
            initial_status = 'UNPAID' if is_unpaid else 'PAID'
            
            # TỰ ĐỘNG TẠO BẢN GHI CÔNG NỢ BÊN BẢNG InvoicePayments
            # Mặc định hạn thanh toán là 7 ngày sau khi bóc tách nếu là hóa đơn UNPAID, nếu PAID thì để trống hạn
            due_date = (datetime.datetime.now() + datetime.timedelta(days=7)).strftime('%Y-%m-%d') if is_unpaid else ""
            
            payment_item = {
                'invoiceId': document_id,
                'userEmail': user_email,
                'status': initial_status,
                'dueDate': due_date
            }
            payments_table.put_item(Item=payment_item)
            
            print(f"Đã lưu thành công dữ liệu của user {user_email} vào DynamoDB!")

        return {
            'statusCode': 200,
            'body': json.dumps('Xử lý hoàn tất!')
        }
        
    except Exception as e:
        print(f"Lỗi: {str(e)}")
        raise e
