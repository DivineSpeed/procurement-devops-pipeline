# Remote state in S3, shared by the laptop and Jenkins.
# The bucket was created once by hand (Terraform cannot create the bucket that stores its own state):
# versioning on, public access blocked, SSE-S3 encryption.
# use_lockfile = native S3 locking (Terraform >= 1.10), no DynamoDB table needed.
terraform {
  backend "s3" {
    bucket       = "achat-tfstate-mohamed-dcp2xz"
    key          = "achat/eks/terraform.tfstate"
    region       = "us-east-1"
    use_lockfile = true
    encrypt      = true
  }
}
