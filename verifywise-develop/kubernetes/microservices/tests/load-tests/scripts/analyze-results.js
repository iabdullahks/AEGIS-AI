#!/usr/bin/env node

/**
 * Load Test Results Analysis Script
 * Analyzes k6 JSON output files and generates detailed performance insights
 */

const fs = require('fs');
const path = require('path');

// Configuration
const RESULTS_DIR = process.argv[2] || 'results';
const OUTPUT_FILE = path.join(RESULTS_DIR, 'analysis_report.json');

// Performance thresholds
const THRESHOLDS = {
  responseTime: {
    excellent: 500,   // < 500ms
    good: 1000,       // < 1s
    acceptable: 2000, // < 2s
    poor: 5000        // < 5s
  },
  errorRate: {
    excellent: 0.01,  // < 1%
    good: 0.02,       // < 2%
    acceptable: 0.05, // < 5%
    poor: 0.1         // < 10%
  },
  throughput: {
    minimum: 10,      // > 10 RPS
    good: 50,         // > 50 RPS
    excellent: 100    // > 100 RPS
  }
};

class LoadTestAnalyzer {
  constructor() {
    this.results = {};
    this.summary = {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      overallScore: 0,
      recommendations: []
    };
  }

  async analyze() {
    console.log('🔍 Analyzing load test results...');
    
    try {
      await this.loadResults();
      this.analyzePerformance();
      this.generateRecommendations();
      this.saveAnalysis();
      this.printSummary();
    } catch (error) {
      console.error('❌ Analysis failed:', error.message);
      process.exit(1);
    }
  }

  async loadResults() {
    if (!fs.existsSync(RESULTS_DIR)) {
      throw new Error(`Results directory not found: ${RESULTS_DIR}`);
    }

    const files = fs.readdirSync(RESULTS_DIR)
      .filter(file => file.endsWith('_results.json'));

    if (files.length === 0) {
      throw new Error('No result files found');
    }

    console.log(`📁 Found ${files.length} result files`);

    for (const file of files) {
      const testName = file.replace('_results.json', '');
      const filePath = path.join(RESULTS_DIR, file);
      
      try {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        this.results[testName] = this.extractMetrics(data);
        console.log(`✅ Loaded results for: ${testName}`);
      } catch (error) {
        console.warn(`⚠️  Failed to load ${file}: ${error.message}`);
      }
    }
  }

  extractMetrics(data) {
    const metrics = data.metrics || {};
    
    return {
      duration: {
        avg: metrics.http_req_duration?.values?.avg || 0,
        p50: metrics.http_req_duration?.values?.['p(50)'] || 0,
        p95: metrics.http_req_duration?.values?.['p(95)'] || 0,
        p99: metrics.http_req_duration?.values?.['p(99)'] || 0,
        max: metrics.http_req_duration?.values?.max || 0
      },
      requests: {
        total: metrics.http_reqs?.values?.count || 0,
        rate: metrics.http_reqs?.values?.rate || 0,
        failed: metrics.http_req_failed?.values?.rate || 0
      },
      customMetrics: this.extractCustomMetrics(metrics),
      testInfo: {
        startTime: data.state?.testRunDurationMs ? Date.now() - data.state.testRunDurationMs : null,
        duration: data.state?.testRunDurationMs || 0
      }
    };
  }

  extractCustomMetrics(metrics) {
    const custom = {};
    
    // Extract custom metrics (those not starting with 'http_')
    Object.keys(metrics).forEach(key => {
      if (!key.startsWith('http_') && !key.startsWith('iteration') && !key.startsWith('vus')) {
        custom[key] = metrics[key].values;
      }
    });
    
    return custom;
  }

  analyzePerformance() {
    console.log('📊 Analyzing performance metrics...');
    
    Object.keys(this.results).forEach(testName => {
      const result = this.results[testName];
      const analysis = {
        responseTimeScore: this.scoreResponseTime(result.duration.p95),
        errorRateScore: this.scoreErrorRate(result.requests.failed),
        throughputScore: this.scoreThroughput(result.requests.rate),
        overallScore: 0,
        issues: [],
        strengths: []
      };

      // Calculate overall score
      analysis.overallScore = (
        analysis.responseTimeScore + 
        analysis.errorRateScore + 
        analysis.throughputScore
      ) / 3;

      // Identify issues and strengths
      this.identifyIssues(testName, result, analysis);
      this.identifyStrengths(testName, result, analysis);

      result.analysis = analysis;
      this.summary.totalTests++;
      
      if (analysis.overallScore >= 70) {
        this.summary.passedTests++;
      } else {
        this.summary.failedTests++;
      }
    });

    // Calculate overall system score
    const scores = Object.values(this.results).map(r => r.analysis.overallScore);
    this.summary.overallScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  }

  scoreResponseTime(p95Time) {
    if (p95Time < THRESHOLDS.responseTime.excellent) return 100;
    if (p95Time < THRESHOLDS.responseTime.good) return 85;
    if (p95Time < THRESHOLDS.responseTime.acceptable) return 70;
    if (p95Time < THRESHOLDS.responseTime.poor) return 50;
    return 25;
  }

  scoreErrorRate(errorRate) {
    if (errorRate < THRESHOLDS.errorRate.excellent) return 100;
    if (errorRate < THRESHOLDS.errorRate.good) return 85;
    if (errorRate < THRESHOLDS.errorRate.acceptable) return 70;
    if (errorRate < THRESHOLDS.errorRate.poor) return 50;
    return 25;
  }

  scoreThroughput(rps) {
    if (rps > THRESHOLDS.throughput.excellent) return 100;
    if (rps > THRESHOLDS.throughput.good) return 85;
    if (rps > THRESHOLDS.throughput.minimum) return 70;
    return 50;
  }

  identifyIssues(testName, result, analysis) {
    // High response times
    if (result.duration.p95 > THRESHOLDS.responseTime.acceptable) {
      analysis.issues.push({
        type: 'performance',
        severity: result.duration.p95 > THRESHOLDS.responseTime.poor ? 'high' : 'medium',
        message: `High response time: P95 is ${result.duration.p95.toFixed(2)}ms`
      });
    }

    // High error rates
    if (result.requests.failed > THRESHOLDS.errorRate.acceptable) {
      analysis.issues.push({
        type: 'reliability',
        severity: result.requests.failed > THRESHOLDS.errorRate.poor ? 'high' : 'medium',
        message: `High error rate: ${(result.requests.failed * 100).toFixed(2)}%`
      });
    }

    // Low throughput
    if (result.requests.rate < THRESHOLDS.throughput.minimum) {
      analysis.issues.push({
        type: 'capacity',
        severity: 'medium',
        message: `Low throughput: ${result.requests.rate.toFixed(2)} RPS`
      });
    }

    // Custom metric issues
    Object.keys(result.customMetrics).forEach(metricName => {
      const metric = result.customMetrics[metricName];
      if (metricName.includes('failure') && metric.rate > 0.05) {
        analysis.issues.push({
          type: 'custom',
          severity: 'medium',
          message: `High ${metricName}: ${(metric.rate * 100).toFixed(2)}%`
        });
      }
    });
  }

  identifyStrengths(testName, result, analysis) {
    // Excellent response times
    if (result.duration.p95 < THRESHOLDS.responseTime.excellent) {
      analysis.strengths.push('Excellent response times');
    }

    // Low error rates
    if (result.requests.failed < THRESHOLDS.errorRate.excellent) {
      analysis.strengths.push('Very low error rate');
    }

    // High throughput
    if (result.requests.rate > THRESHOLDS.throughput.excellent) {
      analysis.strengths.push('High throughput capacity');
    }

    // Consistent performance
    const variability = (result.duration.p99 - result.duration.p50) / result.duration.p50;
    if (variability < 0.5) {
      analysis.strengths.push('Consistent performance across percentiles');
    }
  }

  generateRecommendations() {
    console.log('💡 Generating recommendations...');
    
    const allIssues = Object.values(this.results)
      .flatMap(r => r.analysis.issues);

    // Performance recommendations
    const performanceIssues = allIssues.filter(i => i.type === 'performance');
    if (performanceIssues.length > 0) {
      this.summary.recommendations.push({
        category: 'Performance',
        priority: 'high',
        recommendation: 'Consider implementing caching, optimizing database queries, or scaling horizontally to improve response times.'
      });
    }

    // Reliability recommendations
    const reliabilityIssues = allIssues.filter(i => i.type === 'reliability');
    if (reliabilityIssues.length > 0) {
      this.summary.recommendations.push({
        category: 'Reliability',
        priority: 'high',
        recommendation: 'Investigate error causes, implement better error handling, and consider circuit breakers for external dependencies.'
      });
    }

    // Capacity recommendations
    const capacityIssues = allIssues.filter(i => i.type === 'capacity');
    if (capacityIssues.length > 0) {
      this.summary.recommendations.push({
        category: 'Capacity',
        priority: 'medium',
        recommendation: 'Consider horizontal scaling or optimizing resource allocation to handle higher loads.'
      });
    }

    // Overall system recommendations
    if (this.summary.overallScore < 70) {
      this.summary.recommendations.push({
        category: 'System',
        priority: 'high',
        recommendation: 'Overall system performance is below acceptable levels. Prioritize performance optimization efforts.'
      });
    } else if (this.summary.overallScore > 90) {
      this.summary.recommendations.push({
        category: 'System',
        priority: 'low',
        recommendation: 'System performance is excellent. Consider this configuration for production deployment.'
      });
    }
  }

  saveAnalysis() {
    const analysisData = {
      timestamp: new Date().toISOString(),
      summary: this.summary,
      testResults: this.results,
      thresholds: THRESHOLDS
    };

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(analysisData, null, 2));
    console.log(`💾 Analysis saved to: ${OUTPUT_FILE}`);
  }

  printSummary() {
    console.log('\n📋 LOAD TEST ANALYSIS SUMMARY');
    console.log('================================');
    console.log(`Total Tests: ${this.summary.totalTests}`);
    console.log(`Passed: ${this.summary.passedTests}`);
    console.log(`Failed: ${this.summary.failedTests}`);
    console.log(`Overall Score: ${this.summary.overallScore.toFixed(1)}/100`);
    
    console.log('\n🎯 TEST RESULTS:');
    Object.keys(this.results).forEach(testName => {
      const result = this.results[testName];
      const score = result.analysis.overallScore;
      const status = score >= 70 ? '✅' : '❌';
      
      console.log(`${status} ${testName}: ${score.toFixed(1)}/100`);
      console.log(`   Response Time (P95): ${result.duration.p95.toFixed(2)}ms`);
      console.log(`   Error Rate: ${(result.requests.failed * 100).toFixed(2)}%`);
      console.log(`   Throughput: ${result.requests.rate.toFixed(2)} RPS`);
      
      if (result.analysis.issues.length > 0) {
        console.log(`   Issues: ${result.analysis.issues.length}`);
      }
    });

    if (this.summary.recommendations.length > 0) {
      console.log('\n💡 RECOMMENDATIONS:');
      this.summary.recommendations.forEach((rec, index) => {
        const priority = rec.priority === 'high' ? '🔴' : rec.priority === 'medium' ? '🟡' : '🟢';
        console.log(`${priority} ${rec.category}: ${rec.recommendation}`);
      });
    }

    console.log('\n📊 For detailed analysis, check:', OUTPUT_FILE);
  }
}

// Run analysis
if (require.main === module) {
  const analyzer = new LoadTestAnalyzer();
  analyzer.analyze().catch(error => {
    console.error('Analysis failed:', error);
    process.exit(1);
  });
}

module.exports = LoadTestAnalyzer;