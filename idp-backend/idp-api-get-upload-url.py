import json
import boto3
import uuid

s3_client = boto3.client('s3')
# ĐẢM BẢO TÊN BUCKET NÀY ĐÚNG VỚI BUCKET CỦA BẠN
BUCKET_NAME = 'idp-ingest-bucket-1' 

def lambda_handler(event, context):
    try:
        # LẤY EMAIL TỪ TOKEN COGNITO
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        # 1. Đọc chính xác loại file từ React gửi lên (Hỗ trợ Lambda Proxy)
        query_params = event.get('queryStringParameters') or {}
        content_type = query_params.get('contentType', 'image/jpeg') # Mặc định là jpeg nếu không có
        
        # Tạo tên file ngẫu nhiên và GẮN THÊM EMAIL VÀO ĐƯỜNG DẪN THƯ MỤC
        file_extension = content_type.split('/')[-1]
        file_name = f"uploads/{user_email}/{uuid.uuid4()}.{file_extension}"
        
        # 2. Đóng dấu chữ ký Content-Type chuẩn xác vào vé
        presigned_url = s3_client.generate_presigned_url(
            'put_object',
            Params={
                'Bucket': BUCKET_NAME,
                'Key': file_name,
                'ContentType': content_type # Dòng chốt hạ chống lỗi 403
            },
            ExpiresIn=300
        )
        
        return {
            'statusCode': 200,
            'headers': {
                'Access-Control-Allow-Origin': '*'
            },
            'body': json.dumps({
                'upload_url': presigned_url
            })
        }
    except Exception as e:
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
