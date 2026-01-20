#!/usr/bin/env node

/**
 * Benchmark Comparison Script
 * Compares load test results across different runs to identify performance trends
 */

const fs = require('fs');
const path = require('path');

class BenchmarkComparator {
  constructor() {
    this.comparisons = [];
    this.trends = {};
    this.regressions = [];
    this.improvements = [];
  }

  async compare(baselineDir, currentDir) {
    console.log('📊 Starting benchmark comparison...');
    console.log(`📁 Baseline: ${baselineDir}`);
    console.log(`📁 Current: ${currentDir}`);
    
    try {
      const baselineResults = await this.loadResults(baselineDir, 'baseline');
      const currentResults = await this.loadResults(currentDir, 'current');
      
      this.compareResults(baselineResults, currentResults);
      this.identifyTrends();
      this.generateReport();
      
      return {
        comparisons: this.comparisons,
        trends: this.trends,
        regressions: this.regressions,
        improvements: this.improvements
      };
    } catch (error) {
      console.error('❌ Benchmark comparison failed:', error.message);
      throw error;
    }
  }

  async loadResults(resultsDir, label) {
    if (!fs.existsSync(resultsDir)) {
      throw new Error(`Results directory not found: ${resultsDir}`);
    }

    const files = fs.readdirSync(resultsDir)
      .filter(file => file.endsWith('_results.json'));

    const results = {};
    
    for (const file of files) {
      const testName = file.replace('_results.json', '');
      const filePath = path.join(resultsDir, file);
      
      try {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        results[testName] = this.extractMetrics(data);
      } catch (error) {
        console.warn(`⚠️  Failed to load ${file}: ${error.message}`);
      }
    }

    console.log(`✅ Loaded ${Object.keys(results).length} ${label} results`);
    return results;
  }

  extractMetrics(data) {
    const metrics = data.metrics || {};
    
    return {
      responseTime: {
        avg: metrics.http_req_duration?.values?.avg || 0,
        p50: metrics.http_req_duration?.values?.['p(50)'] || 0,
        p95: metrics.http_req_duration?.values?.['p(95)'] || 0,
        p99: metrics.http_req_duration?.values?.['p(99)'] || 0,
        max: metrics.http_req_duration?.values?.max || 0
      },
      throughput: {
        rps: metrics.http_reqs?.values?.rate || 0,
        total: metrics.http_reqs?.values?.count || 0
      },
      reliability: {
        errorRate: metrics.http_req_failed?.values?.rate || 0,
        successRate: 1 - (metrics.http_req_failed?.values?.rate || 0)
      },
      customMetrics: this.extractCustomMetrics(metrics)
    };
  }

  extractCustomMetrics(metrics) {
    const custom = {};
    
    Object.keys(metrics).forEach(key => {
      if (!key.startsWith('http_') && !key.startsWith('iteration') && !key.startsWith('vus')) {
        custom[key] = metrics[key].values;
      }
    });
    
    return custom;
  }

  compareResults(baseline, current) {
    console.log('🔍 Comparing test results...');
    
    // Find common tests
    const commonTests = Object.keys(baseline).filter(test => current[test]);
    const newTests = Object.keys(current).filter(test => !baseline[test]);
    const removedTests = Object.keys(baseline).filter(test => !current[test]);
    
    console.log(`📊 Common tests: ${commonTests.length}`);
    console.log(`➕ New tests: ${newTests.length}`);
    console.log(`➖ Removed tests: ${removedTests.length}`);
    
    // Compare common tests
    commonTests.forEach(testName => {
      const baselineMetrics = baseline[testName];
      const currentMetrics = current[testName];
      
      const comparison = this.compareTestMetrics(testName, baselineMetrics, currentMetrics);
      this.comparisons.push(comparison);
      
      // Identify significant changes
      this.identifySignificantChanges(comparison);
    });
    
    // Note new and removed tests
    newTests.forEach(testName => {
      this.improvements.push({
        test: testName,
        type: 'new_test',
        description: 'New test scenario added',
        impact: 'positive'
      });
    });
    
    removedTests.forEach(testName => {
      this.regressions.push({
        test: testName,
        type: 'removed_test',
        description: 'Test scenario removed',
        impact: 'negative'
      });
    });
  }

  compareTestMetrics(testName, baseline, current) {
    const comparison = {
      test: testName,
      responseTime: this.compareMetric('Response Time', baseline.responseTime, current.responseTime),
      throughput: this.compareMetric('Throughput', baseline.throughput, current.throughput),
      reliability: this.compareMetric('Reliability', baseline.reliability, current.reliability),
      overallChange: 'neutral'
    };
    
    // Calculate overall change
    const significantChanges = [
      comparison.responseTime.p95.change,
      comparison.throughput.rps.change,
      comparison.reliability.errorRate.change
    ].filter(change => Math.abs(change) > 10); // > 10% change
    
    if (significantChanges.length > 0) {
      const avgChange = significantChanges.reduce((a, b) => a + b, 0) / significantChanges.length;
      comparison.overallChange = avgChange > 5 ? 'improved' : avgChange < -5 ? 'degraded' : 'neutral';
    }
    
    return comparison;
  }

  compareMetric(metricName, baseline, current) {
    const comparison = {};
    
    Object.keys(baseline).forEach(key => {
      const baselineValue = baseline[key];
      const currentValue = current[key];
      
      if (typeof baselineValue === 'number' && typeof currentValue === 'number') {
        const change = baselineValue > 0 ? ((currentValue - baselineValue) / baselineValue) * 100 : 0;
        const direction = change > 0 ? 'increased' : change < 0 ? 'decreased' : 'unchanged';
        
        comparison[key] = {
          baseline: baselineValue,
          current: currentValue,
          change: change,
          direction: direction,
          significant: Math.abs(change) > 5 // > 5% change is significant
        };
      }
    });
    
    return comparison;
  }

  identifySignificantChanges(comparison) {
    const testName = comparison.test;
    
    // Response time regressions
    if (comparison.responseTime.p95.change > 20) {
      this.regressions.push({
        test: testName,
        type: 'response_time_regression',
        metric: 'P95 Response Time',
        change: comparison.responseTime.p95.change,
        description: `Response time increased by ${comparison.responseTime.p95.change.toFixed(1)}%`,
        impact: 'negative'
      });
    }
    
    // Response time improvements
    if (comparison.responseTime.p95.change < -20) {
      this.improvements.push({
        test: testName,
        type: 'response_time_improvement',
        metric: 'P95 Response Time',
        change: comparison.responseTime.p95.change,
        description: `Response time decreased by ${Math.abs(comparison.responseTime.p95.change).toFixed(1)}%`,
        impact: 'positive'
      });
    }
    
    // Throughput regressions
    if (comparison.throughput.rps.change < -15) {
      this.regressions.push({
        test: testName,
        type: 'throughput_regression',
        metric: 'Requests per Second',
        change: comparison.throughput.rps.change,
        description: `Throughput decreased by ${Math.abs(comparison.throughput.rps.change).toFixed(1)}%`,
        impact: 'negative'
      });
    }
    
    // Throughput improvements
    if (comparison.throughput.rps.change > 15) {
      this.improvements.push({
        test: testName,
        type: 'throughput_improvement',
        metric: 'Requests per Second',
        change: comparison.throughput.rps.change,
        description: `Throughput increased by ${comparison.throughput.rps.change.toFixed(1)}%`,
        impact: 'positive'
      });
    }
    
    // Error rate regressions
    if (comparison.reliability.errorRate.change > 50) {
      this.regressions.push({
        test: testName,
        type: 'reliability_regression',
        metric: 'Error Rate',
        change: comparison.reliability.errorRate.change,
        description: `Error rate increased by ${comparison.reliability.errorRate.change.toFixed(1)}%`,
        impact: 'critical'
      });
    }
    
    // Error rate improvements
    if (comparison.reliability.errorRate.change < -30) {
      this.improvements.push({
        test: testName,
        type: 'reliability_improvement',
        metric: 'Error Rate',
        change: comparison.reliability.errorRate.change,
        description: `Error rate decreased by ${Math.abs(comparison.reliability.errorRate.change).toFixed(1)}%`,
        impact: 'positive'
      });
    }
  }

  identifyTrends() {
    console.log('📈 Identifying performance trends...');
    
    // Overall system trends
    const allComparisons = this.comparisons;
    
    // Response time trend
    const responseTimeChanges = allComparisons.map(c => c.responseTime.p95.change);
    const avgResponseTimeChange = responseTimeChanges.reduce((a, b) => a + b, 0) / responseTimeChanges.length;
    
    this.trends.responseTime = {
      direction: avgResponseTimeChange > 5 ? 'degrading' : avgResponseTimeChange < -5 ? 'improving' : 'stable',
      averageChange: avgResponseTimeChange,
      testsAffected: responseTimeChanges.filter(change => Math.abs(change) > 10).length
    };
    
    // Throughput trend
    const throughputChanges = allComparisons.map(c => c.throughput.rps.change);
    const avgThroughputChange = throughputChanges.reduce((a, b) => a + b, 0) / throughputChanges.length;
    
    this.trends.throughput = {
      direction: avgThroughputChange > 5 ? 'improving' : avgThroughputChange < -5 ? 'degrading' : 'stable',
      averageChange: avgThroughputChange,
      testsAffected: throughputChanges.filter(change => Math.abs(change) > 10).length
    };
    
    // Reliability trend
    const errorRateChanges = allComparisons.map(c => c.reliability.errorRate.change);
    const avgErrorRateChange = errorRateChanges.reduce((a, b) => a + b, 0) / errorRateChanges.length;
    
    this.trends.reliability = {
      direction: avgErrorRateChange > 5 ? 'degrading' : avgErrorRateChange < -5 ? 'improving' : 'stable',
      averageChange: avgErrorRateChange,
      testsAffected: errorRateChanges.filter(change => Math.abs(change) > 10).length
    };
  }

  generateReport() {
    console.log('\n📋 BENCHMARK COMPARISON REPORT');
    console.log('===============================');
    
    // Summary
    console.log(`\n📊 SUMMARY:`);
    console.log(`Tests Compared: ${this.comparisons.length}`);
    console.log(`Improvements: ${this.improvements.length}`);
    console.log(`Regressions: ${this.regressions.length}`);
    
    // Overall trends
    console.log(`\n📈 OVERALL TRENDS:`);
    Object.entries(this.trends).forEach(([metric, trend]) => {
      const trendEmoji = {
        improving: '📈',
        degrading: '📉',
        stable: '➡️'
      };
      
      console.log(`${trendEmoji[trend.direction]} ${metric.toUpperCase()}: ${trend.direction}`);
      console.log(`   Average Change: ${trend.averageChange.toFixed(1)}%`);
      console.log(`   Tests Affected: ${trend.testsAffected}`);
    });
    
    // Significant regressions
    if (this.regressions.length > 0) {
      console.log(`\n🚨 PERFORMANCE REGRESSIONS:`);
      this.regressions
        .sort((a, b) => {
          const impactOrder = { critical: 3, negative: 2, neutral: 1 };
          return impactOrder[b.impact] - impactOrder[a.impact];
        })
        .slice(0, 5)
        .forEach((regression, index) => {
          const impactEmoji = regression.impact === 'critical' ? '🚨' : '🔴';
          console.log(`${impactEmoji} ${index + 1}. ${regression.test} - ${regression.metric}`);
          console.log(`   ${regression.description}`);
        });
    }
    
    // Significant improvements
    if (this.improvements.length > 0) {
      console.log(`\n✅ PERFORMANCE IMPROVEMENTS:`);
      this.improvements
        .slice(0, 5)
        .forEach((improvement, index) => {
          console.log(`🟢 ${index + 1}. ${improvement.test} - ${improvement.metric || 'General'}`);
          console.log(`   ${improvement.description}`);
        });
    }
    
    // Test-by-test comparison
    console.log(`\n📊 DETAILED COMPARISON:`);
    this.comparisons.forEach(comparison => {
      const changeEmoji = {
        improved: '📈',
        degraded: '📉',
        neutral: '➡️'
      };
      
      console.log(`${changeEmoji[comparison.overallChange]} ${comparison.test}:`);
      console.log(`   Response Time (P95): ${comparison.responseTime.p95.change.toFixed(1)}%`);
      console.log(`   Throughput (RPS): ${comparison.throughput.rps.change.toFixed(1)}%`);
      console.log(`   Error Rate: ${comparison.reliability.errorRate.change.toFixed(1)}%`);
    });
  }

  saveComparison(outputFile) {
    const comparisonData = {
      timestamp: new Date().toISOString(),
      summary: {
        testsCompared: this.comparisons.length,
        improvements: this.improvements.length,
        regressions: this.regressions.length
      },
      trends: this.trends,
      comparisons: this.comparisons,
      improvements: this.improvements,
      regressions: this.regressions
    };

    fs.writeFileSync(outputFile, JSON.stringify(comparisonData, null, 2));
    console.log(`💾 Benchmark comparison saved to: ${outputFile}`);
  }
}

// CLI usage
if (require.main === module) {
  const baselineDir = process.argv[2];
  const currentDir = process.argv[3];
  const outputFile = process.argv[4] || 'benchmark_comparison.json';
  
  if (!baselineDir || !currentDir) {
    console.error('Usage: node benchmark-comparison.js <baseline-dir> <current-dir> [output-file]');
    process.exit(1);
  }
  
  const comparator = new BenchmarkComparator();
  comparator.compare(baselineDir, currentDir)
    .then(() => {
      comparator.saveComparison(outputFile);
      console.log('\n✅ Benchmark comparison completed successfully');
    })
    .catch(error => {
      console.error('❌ Benchmark comparison failed:', error);
      process.exit(1);
    });
}

module.exports = BenchmarkComparator;