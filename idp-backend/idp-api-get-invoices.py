import json
import boto3
import os
from boto3.dynamodb.conditions import Attr
from decimal import Decimal

# --- BẠN CẦN ĐIỀN TÊN BUCKET VÀO ĐÂY ---
# Bucket mà bạn dùng để chứa file khi upload lên ấy
S3_BUCKET_NAME = os.environ.get('S3_BUCKET', 'idp-ingest-bucket-1')

s3_client = boto3.client('s3')

class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal): return float(obj)
        return super(DecimalEncoder, self).default(obj)

dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('InvoicesData') 

def generate_presigned_url(s3_key):
    """Tạo presigned URL để frontend hiển thị ảnh (thời hạn 1 giờ)"""
    if not s3_key:
        return None
    try:
        url = s3_client.generate_presigned_url(
            ClientMethod='get_object',
            Params={
                'Bucket': S3_BUCKET_NAME,
                'Key': s3_key
            },
            ExpiresIn=3600
        )
        return url
    except Exception as e:
        print(f"Error generating presigned URL: {e}")
        return None

def lambda_handler(event, context):
    try:
        # 1. LẤY EMAIL TỪ TOKEN COGNITO
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        # 2. CHỈ QUÉT HÓA ĐƠN CỦA USER NÀY
        response = table.scan(
            FilterExpression=Attr('userEmail').eq(user_email)
        )
        items = response.get('Items', [])
        formatted_items = []
        
        for item in items:
            ext = item.get('extracted_data', {})
            if not ext: continue # Bỏ qua nếu không có dữ liệu bóc tách
            
            # Làm sạch tiền tệ (xóa dấu chấm)
            amount_str = ext.get('total_amount') or '0'
            try:
                clean_amount = float(str(amount_str).replace('.', '').replace(',', ''))
            except:
                clean_amount = 0
                
            # Tạo Presigned URL cho Frontend
            # Dùng original_filename làm s3_key
            s3_key = item.get('original_filename') 
            image_url = generate_presigned_url(s3_key)
                
            # Đổi tên key cho khớp với Frontend
            mapped_item = {
                'id': item.get('documentId'), # documentId là khóa chính
                'VendorName': ext.get('vendor_name') or 'Chưa xác định',
                'InvoiceDate': ext.get('date') or 'N/A',
                'TotalAmount': clean_amount,
                'TaxID': ext.get('tax_id') or 'N/A',
                'Category': ext.get('category') or 'Chưa phân loại',
                'imageUrl': image_url # Link để Frontend hiển thị ảnh gốc
            }
            
            # Data Masking: Che mã số thuế (Mình tạm TẮT phần này)
            # LÝ DO: Nếu che mã số thuế thành ******, khi người dùng bấm "Chỉnh sửa" 
            # nó sẽ hiện ****** vào ô nhập, và nếu họ bấm Lưu, nó sẽ ghi đè ****** vào Database làm hỏng dữ liệu gốc.
            # Nếu bạn vẫn muốn che, có thể tạo thêm trường 'MaskedTaxID' riêng biệt.
            
            """
            tax_id = mapped_item['TaxID']
            if tax_id != 'N/A' and len(str(tax_id)) > 4:
                mapped_item['TaxID'] = '******' + str(tax_id)[-4:]
            """
                
            formatted_items.append(mapped_item)
            
        return {
            'statusCode': 200,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps(formatted_items, cls=DecimalEncoder)
        }
    except Exception as e:
        return {'statusCode': 500, 'headers': {'Access-Control-Allow-Origin': '*'}, 'body': json.dumps(f"Lỗi: {str(e)}")}

# import json
# import boto3
# from decimal import Decimal

# class DecimalEncoder(json.JSONEncoder):
#     def default(self, obj):
#         if isinstance(obj, Decimal): return float(obj)
#         return super(DecimalEncoder, self).default(obj)

# dynamodb = boto3.resource('dynamodb')
# table = dynamodb.Table('InvoicesData') 

# def lambda_handler(event, context):
#     try:
#         response = table.scan()
#         items = response.get('Items', [])
#         formatted_items = []
        
#         for item in items:
#             ext = item.get('extracted_data', {})
#             if not ext: continue # Bỏ qua nếu không có dữ liệu bóc tách
            
#             # Làm sạch tiền tệ (xóa dấu chấm)
#             amount_str = ext.get('total_amount') or '0'
#             try:
#                 clean_amount = float(str(amount_str).replace('.', '').replace(',', ''))
#             except:
#                 clean_amount = 0
                
#             # Đổi tên key cho khớp với Frontend
#             mapped_item = {
#                 'VendorName': ext.get('vendor_name') or 'Chưa xác định',
#                 'InvoiceDate': ext.get('date') or 'N/A',
#                 'TotalAmount': clean_amount,
#                 'TaxID': ext.get('tax_id') or 'N/A'
#             }
            
#             # Data Masking: Che mã số thuế
#             tax_id = mapped_item['TaxID']
#             if tax_id != 'N/A' and len(str(tax_id)) > 4:
#                 mapped_item['TaxID'] = '******' + str(tax_id)[-4:]
                
#             formatted_items.append(mapped_item)
            
#         return {
#             'statusCode': 200,
#             'headers': {'Access-Control-Allow-Origin': '*'},
#             'body': json.dumps(formatted_items, cls=DecimalEncoder)
#         }
#     except Exception as e:
#         return {'statusCode': 500, 'body': json.dumps(f"Lỗi: {str(e)}")}
