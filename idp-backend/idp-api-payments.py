import json
import boto3
import urllib.parse
from boto3.dynamodb.conditions import Key

dynamodb = boto3.resource('dynamodb', region_name='us-east-1')
payments_table = dynamodb.Table('InvoicePayments')

# Helper function để trả về Response có định dạng CORS chuẩn
def build_response(status_code, body):
    return {
        'statusCode': status_code,
        'headers': {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,Authorization',
            'Access-Control-Allow-Methods': 'OPTIONS,GET,PUT',
        },
        'body': json.dumps(body)
    }

def lambda_handler(event, context):
    try:
        # Lấy thông tin user từ Cognito token
        claims = event['requestContext']['authorizer']['claims']
        user_email = claims.get('email')
        
        if not user_email:
            return build_response(401, {'message': 'Unauthorized'})

        http_method = event.get('httpMethod')
        
        # ----------------------------------------------------
        # 1. GET: Lấy danh sách trạng thái thanh toán của User
        # ----------------------------------------------------
        if http_method == 'GET':
            # Dùng scan lọc theo userEmail (vì quy mô đồ án nhỏ)
            response = payments_table.scan(
                FilterExpression=boto3.dynamodb.conditions.Attr('userEmail').eq(user_email)
            )
            payments = response.get('Items', [])
            
            # Format dữ liệu để trả về dạng Dict cho Frontend dễ xử lý
            payment_dict = {}
            for p in payments:
                payment_dict[p['invoiceId']] = {
                    'status': p.get('status', 'UNPAID'),
                    'dueDate': p.get('dueDate', '')
                }
                
            return build_response(200, {'payments': payment_dict})

        # ----------------------------------------------------
        # 2. PUT: Cập nhật trạng thái thanh toán hoặc Ngày đến hạn
        # ----------------------------------------------------
        elif http_method == 'PUT':
            body = json.loads(event.get('body', '{}'))
            invoice_id = body.get('invoiceId')
            status = body.get('status')
            due_date = body.get('dueDate')
            
            if not invoice_id:
                return build_response(400, {'message': 'Thiếu invoiceId'})
                
            # Tạo biểu thức cập nhật (UpdateExpression) linh hoạt
            update_expression = "SET userEmail = :email"
            expression_values = {':email': user_email}
            
            if status is not None:
                update_expression += ", #s = :status"
                expression_values[':status'] = status
            if due_date is not None:
                update_expression += ", dueDate = :dueDate"
                expression_values[':dueDate'] = due_date

            # Cập nhật DynamoDB (Nếu chưa có thì sẽ tự tạo nhờ update)
            payments_table.update_item(
                Key={'invoiceId': invoice_id},
                UpdateExpression=update_expression,
                ExpressionAttributeValues=expression_values,
                ExpressionAttributeNames={"#s": "status"} if status is not None else {}
            )
            
            return build_response(200, {'message': 'Cập nhật thành công'})

        else:
            return build_response(405, {'message': f'Method {http_method} Not Allowed'})

    except Exception as e:
        print(f"Lỗi hệ thống: {str(e)}")
        return build_response(500, {'message': f"Lỗi server: {str(e)}"})
