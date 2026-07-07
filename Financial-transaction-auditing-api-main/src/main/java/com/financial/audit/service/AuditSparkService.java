package com.financial.audit.service;

import com.financial.audit.model.Transaction;
import org.apache.spark.sql.Dataset;
import org.apache.spark.sql.Row;
import org.apache.spark.sql.SparkSession;
import org.apache.spark.sql.Encoders;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.io.Serializable;
import java.util.List;

@Service
public class AuditSparkService implements Serializable {
    private static final long serialVersionUID = 1L;

    private transient SparkSession spark;

    @PostConstruct
    public void init() {
        System.setProperty("spark.ui.enabled", "false");
        
        this.spark = SparkSession.builder()
                .appName("TransactionAuditor")
                .master("local[*]")
                .config("spark.driver.bindAddress", "127.0.0.1")
                .getOrCreate();
    }

    @PreDestroy
    public void close() {
        if (this.spark != null) {
            this.spark.stop();
        }
    }

    public double analyzeTransactionRisk(Transaction transaction, List<Transaction> history) {
        if (history == null || history.isEmpty()) {
            return transaction.getAmount() > 10000.0 ? 0.8 : 0.1;
        }

        Dataset<Transaction> ds = spark.createDataset(history, Encoders.bean(Transaction.class));
        
        Dataset<Transaction> senderStats = ds.filter(ds.col("sender").equalTo(transaction.getSender()));
        long count = senderStats.count();
        
        Row firstRow = senderStats.selectExpr("sum(amount)").first();
        double totalAmount = (firstRow != null && !firstRow.isNullAt(0)) 
                ? firstRow.getDouble(0) 
                : 0.0;

        double riskScore = 0.0;

        if (count > 5) {
            riskScore += 0.4;
        }

        if (totalAmount + transaction.getAmount() > 50000.0) {
            riskScore += 0.4;
        }

        if (transaction.getAmount() > 10000.0) {
            riskScore += 0.2;
        }

        return Math.min(riskScore, 1.0);
    }
}
