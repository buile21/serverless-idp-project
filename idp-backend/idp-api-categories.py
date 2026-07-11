import json
import boto3

# Kết nối DynamoDB
dynamodb = boto3.resource('dynamodb')
table = dynamodb.Table('UserCategories')

# Danh mục mặc định cho user mới tinh
DEFAULT_CATEGORIES = ["Đi lại", "Ăn uống", "Mua sắm", "Tiện ích", "Văn phòng phẩm", "Khác"]

def lambda_handler(event, context):
    try:
        # Lấy Email người dùng từ Token (Cognito)
        authorizer = event.get('requestContext', {}).get('authorizer', {})
        claims = authorizer.get('claims') if authorizer else {}
        user_email = claims.get('email', 'unknown_user')

        http_method = event.get('httpMethod')

        # XỬ LÝ METHOD GET: Lấy danh sách danh mục
        if http_method == 'GET':
            response = table.get_item(Key={'userEmail': user_email})
            
            if 'Item' in response and 'categories' in response['Item']:
                # Nếu đã có data trong bảng, trả về danh sách đó
                categories = response['Item']['categories']
            else:
                # Nếu user mới chưa có gì, trả về danh mục mặc định
                categories = DEFAULT_CATEGORIES
                
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Credentials': True
                },
                'body': json.dumps({'categories': categories}, ensure_ascii=False)
            }

        # XỬ LÝ METHOD PUT: Lưu danh sách danh mục mới
        elif http_method == 'PUT':
            body = json.loads(event.get('body', '{}'))
            new_categories = body.get('categories', [])
            
            # Cập nhật mảng categories vào DynamoDB
            table.put_item(
                Item={
                    'userEmail': user_email,
                    'categories': new_categories
                }
            )
            
            return {
                'statusCode': 200,
                'headers': {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Credentials': True
                },
                'body': json.dumps({'message': 'Lưu danh mục thành công!'}, ensure_ascii=False)
            }

        else:
            return {
                'statusCode': 400,
                'headers': {'Access-Control-Allow-Origin': '*'},
                'body': json.dumps({'error': 'Method không được hỗ trợ'})
            }

    except Exception as e:
        print(f"Error: {str(e)}")
        return {
            'statusCode': 500,
            'headers': {'Access-Control-Allow-Origin': '*'},
            'body': json.dumps({'error': str(e)})
        }
